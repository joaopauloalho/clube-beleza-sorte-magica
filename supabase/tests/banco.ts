import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

/**
 * Banco de teste em memória. Parte do que já existia no Supabase antes das migrations do repositório
 * e aplica todas elas em ordem. Nunca fala com o projeto de produção.
 */
const PASTA = new URL('../migrations/', import.meta.url)

const ANTES_DAS_MIGRATIONS = `
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable
  as $$ select jsonb_build_object('email', nullif(current_setting('app.email', true), '')) $$;
grant usage on schema auth to anon, authenticated, service_role;
grant select on auth.users to service_role;

-- O padrão do Supabase libera tabela e função novas para todos. Sem isto o teste não pegaria
-- um revoke esquecido.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create table public.leads (
  id uuid primary key default gen_random_uuid(), nome text not null, email text not null unique,
  whatsapp text not null, plano_interesse text, status text default 'pendente',
  created_at timestamptz default now(), cpf text, checkout_id text
);
create table public.planos (
  id uuid primary key default gen_random_uuid(), nome text not null, preco numeric not null,
  brinde text not null, valor_brinde numeric not null, credito_sorteio numeric not null,
  desconto_servicos text not null, destaque boolean default false, ativo boolean default true
);
create table public.grupos (
  id uuid primary key default gen_random_uuid(), nome text not null, plano_id uuid references public.planos (id),
  total_vagas integer default 24, vagas_preenchidas integer default 0, status text default 'aberto',
  created_at timestamptz default now()
);
create table public.membros (
  id uuid primary key default gen_random_uuid(), lead_id uuid references public.leads (id),
  plano_id uuid references public.planos (id), grupo_id uuid references public.grupos (id),
  numero_sorteio integer, status text default 'ativo', data_contemplacao timestamptz,
  created_at timestamptz default now()
);
alter table public.leads enable row level security;
alter table public.planos enable row level security;
alter table public.grupos enable row level security;
alter table public.membros enable row level security;

insert into public.planos (nome, preco, brinde, valor_brinde, credito_sorteio, desconto_servicos) values
  ('Beleza Essencial', 49.9, 'x', 1, 700, '10%'),
  ('Beleza Radiante', 69.9, 'x', 1, 1000, '15%'),
  ('Beleza Suprema', 99.9, 'x', 1, 1500, '20%');
insert into public.leads (nome, email, whatsapp, cpf) values
  ('Cadastro Antigo Um', 'antiga1@exemplo.test', '(43) 98888-0001', '52998224725'),
  ('Cadastro Antigo Dois', 'antiga2@exemplo.test', '(43) 98888-0002', null);
`

export const MIGRATION_DO_LANCAMENTO = '20261226180000_lancamento_50_vagas.sql'

export function migrations(): string[] {
  return readdirSync(PASTA).filter((nome) => nome.endsWith('.sql')).sort()
}

export function lerMigration(nome: string): string {
  return readFileSync(new URL(nome, PASTA), 'utf8')
}

/** `antesDe` para na migration anterior, para testar o que ela muda em um banco já em uso. */
export async function criarBanco({ antesDe }: { antesDe?: string } = {}): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(ANTES_DAS_MIGRATIONS)
  for (const nome of migrations()) {
    if (nome === antesDe) break
    await db.exec(lerMigration(nome))
  }
  return db
}

export type Papel = 'anon' | 'authenticated' | 'service_role'

/** Resposta do banco sem tipo, como chega pelo supabase-js. Os testes conferem os campos um a um. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DoBanco = any

/** Roda como o papel do Supabase, com a conta logada quando houver, e volta para o dono do banco. */
export async function como<T>(db: PGlite, papel: Papel, uid: string | null, acao: () => Promise<T>): Promise<T> {
  const sessao = (conta: string | null) => db.query(
    `select set_config('app.uid', $1, false), set_config('app.email', coalesce((select email from auth.users where id::text = $1), ''), false)`,
    [conta ?? ''],
  )
  await sessao(uid)
  await db.exec(`set role ${papel}`)
  try {
    return await acao()
  } finally {
    await db.exec('reset role')
    await sessao(null)
  }
}

export async function linhas<T = Record<string, DoBanco>>(db: PGlite, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows
}

export async function valor<T = DoBanco>(db: PGlite, sql: string, params: unknown[] = []): Promise<T> {
  const [linha] = await linhas<Record<string, T>>(db, sql, params)
  return Object.values(linha)[0]
}

/** Chama a função pelo nome dos parâmetros, como o supabase-js faz. */
export async function chamar<T = DoBanco>(db: PGlite, funcao: string, args: Record<string, unknown> = {}): Promise<T> {
  const nomes = Object.keys(args)
  const lista = nomes.map((nome, i) => `${nome} => $${i + 1}`).join(', ')
  return valor<T>(db, `select public.${funcao}(${lista})`, Object.values(args))
}

export async function criarConta(db: PGlite, email: string): Promise<string> {
  return valor<string>(db, 'insert into auth.users (email) values ($1) returning id', [email])
}

export async function criarOperador(db: PGlite): Promise<string> {
  const id = await criarConta(db, 'operador@exemplo.test')
  await db.query(`insert into public.user_roles (user_id, role) values ($1, 'operador')`, [id])
  return id
}

export function cpfDeTeste(n: number): string {
  const digitos = String(100000000 + n * 7919).slice(0, 9).split('').map(Number)
  const verificador = (parte: number[]) => {
    const resto = (parte.reduce((soma, d, i) => soma + d * (parte.length + 1 - i), 0) * 10) % 11
    return resto === 10 ? 0 : resto
  }
  digitos.push(verificador(digitos))
  digitos.push(verificador(digitos))
  return digitos.join('')
}

export const foneDeTeste = (n: number) => `439${String(90000000 + n)}`

export async function reservar(
  db: PGlite,
  n: number,
  plano: 'radiante' | 'suprema',
  extra: Record<string, unknown> = {},
): Promise<{ uid: string; resposta: DoBanco }> {
  const uid = await criarConta(db, `pessoa${n}@exemplo.test`)
  const resposta = await como(db, 'authenticated', uid, () => reservarComo(db, n, plano, extra))
  return { uid, resposta }
}

export async function reservarComo(
  db: PGlite,
  n: number,
  plano: string,
  extra: Record<string, unknown> = {},
): Promise<DoBanco> {
  const { VERSAO_REGULAMENTO } = await import('../../src/lib/regulamento')
  return chamar(db, 'reservar_cota', {
    p_plano_slug: plano,
    p_nome: `Pessoa Teste ${n}`,
    p_cpf: cpfDeTeste(n),
    p_whatsapp: foneDeTeste(n),
    p_aceitou_regulamento: true,
    p_opt_in_whatsapp: false,
    p_versao_regulamento: VERSAO_REGULAMENTO,
    ...extra,
  })
}

/** Troca o relógio do clube por um que o teste controla, para viver o ano inteiro em segundos. */
export async function usarRelogio(db: PGlite, inicio: string): Promise<(data: string) => Promise<void>> {
  await db.exec(`
    create or replace function public.hoje_do_clube() returns date language sql stable
    set search_path = public
    as $$ select current_setting('app.hoje')::date $$;
  `)
  const definir = async (data: string) => {
    await db.query(`select set_config('app.hoje', $1, false)`, [data])
  }
  await definir(inicio)
  return definir
}

/** Paga pelo painel e grava o registro no dia simulado, ao meio-dia de Londrina. */
export async function pagar(db: PGlite, input: { membro: string; mes: string; dia: string; ator: string }): Promise<DoBanco> {
  const feito = await como(db, 'service_role', null, () =>
    chamar(db, 'registrar_pagamento_manual', {
      p_membro_id: input.membro,
      p_competencia: input.mes,
      p_valor_centavos: 9900,
      p_forma: 'pix_direto',
      p_observacao: null,
      p_ator: input.ator,
    }))
  await db.query(`update public.pagamentos set created_at = $1 where id = $2`, [`${input.dia}T12:00:00-03:00`, feito.pagamento_id])
  return feito
}

/** Espera o código de erro que a função levanta (raise exception 'codigo'). */
export async function erroDe(acao: () => Promise<unknown>): Promise<string> {
  try {
    await acao()
  } catch (erro) {
    return (erro as Error).message
  }
  return 'sem_erro'
}
