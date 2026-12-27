import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { PGlite } from '@electric-sql/pglite'
import { TEXTO_OPTIN_LISTA, TEXTO_OPTIN_WHATSAPP } from '../../src/lib/copy'
import { PLANS } from '../../src/lib/plans'
import { TEXTO_REGULAMENTO, VERSAO_REGULAMENTO } from '../../src/lib/regulamento'
import { criarBanco, lerMigration, linhas, MIGRATION_DO_LANCAMENTO, migrations, valor } from './banco'

/** Banco com gente antiga dentro, antes e depois da migration de lançamento. */
let db: PGlite
let leadsAntes: unknown
let planosAntes: Array<Record<string, unknown>>

async function aplicarDoLancamentoEmDiante() {
  for (const nome of migrations().filter((item) => item >= MIGRATION_DO_LANCAMENTO)) await db.exec(lerMigration(nome))
}

before(async () => {
  db = await criarBanco({ antesDe: MIGRATION_DO_LANCAMENTO })
  await db.exec(`
    insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000000001', 'assinante.antiga@exemplo.test');
    insert into public.leads (id, nome, email, whatsapp, whatsapp_normalizado, cpf, status, user_id)
      values ('00000000-0000-4000-8000-0000000000a1', 'Assinante Antiga', 'assinante.antiga@exemplo.test', '43977770001', '43977770001', '11144477735', 'adesao', '00000000-0000-4000-8000-000000000001');
    insert into public.grupos (id, nome, plano_id, total_vagas, vagas_preenchidas)
      select '00000000-0000-4000-8000-0000000000b1', 'Grupo antigo', id, 24, 1 from public.planos where slug = 'essencial';
    insert into public.membros (id, lead_id, plano_id, grupo_id, user_id, cota, status)
      select '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', id, '00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000001', 1, 'aguardando_grupo'
      from public.planos where slug = 'essencial';
  `)
  leadsAntes = await linhas(db, 'select * from public.leads order by id')
  planosAntes = await linhas(db, 'select * from public.planos order by id')
  await aplicarDoLancamentoEmDiante()
})

after(() => db.close())

test('a migration não altera nenhum cadastro nem quem já assinou', async () => {
  assert.deepEqual(await linhas(db, 'select * from public.leads order by id'), leadsAntes)
  const [membro] = await linhas(db, `select m.status, m.cota, p.slug, p.preco::int as preco, p.ativo, g.total_vagas
    from public.membros m join public.planos p on p.id = m.plano_id join public.grupos g on g.id = m.grupo_id`)
  assert.deepEqual(membro, { status: 'aguardando_grupo', cota: 1, slug: 'essencial', preco: 50, ativo: false, total_vagas: 24 })
})

test('os planos antigos continuam guardados, só saem da venda', async () => {
  const antigos = await linhas(db, 'select * from public.planos where not ativo order by id')
  assert.equal(antigos.length, 3)
  assert.deepEqual(antigos, planosAntes.map((plano) => ({ ...plano, ativo: false })))
})

test('os dois planos à venda têm os valores de src/lib/plans.ts e nenhum produto da AbacatePay reaproveitado', async () => {
  const ativos = await linhas(db, `select slug, nome, preco::float as preco, total_12_meses::float as total, credito_sorteio::float as credito,
    preco_membro_pct::float as membro, bonus_clinica_pct::float as bonus, desconto_servicos, destaque, brinde, abacate_product_id
    from public.planos where ativo order by preco desc`)
  assert.deepEqual(ativos.map((plano) => plano.slug), PLANS.map((plano) => plano.slug))
  for (const plano of PLANS) {
    const linha = ativos.find((item) => item.slug === plano.slug)
    assert.equal(linha.nome, plano.nome)
    assert.equal(linha.preco, plano.mensalidade)
    assert.equal(linha.total, plano.total12)
    assert.equal(linha.credito, plano.credito)
    assert.equal(linha.membro, Math.round(plano.precoMembro * 100))
    assert.equal(linha.bonus, Math.round(plano.bonusClinica * 100))
    assert.equal(linha.desconto_servicos, `${Math.round(plano.precoMembro * 100)}%`)
    assert.equal(linha.destaque, plano.destaque)
    assert.equal(linha.abacate_product_id, null)
  }
  assert.deepEqual(ativos.map((plano) => plano.brinde), ['Microagulhamento', 'Peeling'])
})

test('aplicar duas vezes não duplica plano nem quebra', async () => {
  await aplicarDoLancamentoEmDiante()
  assert.equal(await valor(db, 'select count(*)::int from public.planos'), 5)
  assert.equal(await valor(db, 'select count(*)::int from public.planos where ativo'), 2)
})

test('o texto que o banco grava no aceite é o mesmo que a tela mostra', async () => {
  assert.equal(await valor(db, `select public.texto_consentimento('regulamento')`), TEXTO_REGULAMENTO)
  assert.equal(await valor(db, `select public.texto_consentimento('whatsapp_opt_in')`), TEXTO_OPTIN_WHATSAPP)
  assert.equal(await valor(db, `select public.texto_consentimento('whatsapp_lista')`), TEXTO_OPTIN_LISTA)
  assert.equal(await valor(db, 'select public.versao_regulamento()'), VERSAO_REGULAMENTO)
})

test('visitante e conta comum só alcançam as funções públicas', async () => {
  const abertas = async (papel: string) =>
    (await linhas<{ proname: string }>(db, `select proname from pg_proc
      where pronamespace = 'public'::regnamespace and prorettype <> 'trigger'::regtype
        and has_function_privilege($1, oid, 'execute') order by proname`, [papel])).map((linha) => linha.proname)
  assert.deepEqual(await abertas('anon'), ['adesao_aberta', 'registrar_lista_espera', 'texto_consentimento', 'whatsapp_normalizado'])
  assert.deepEqual(await abertas('authenticated'), [
    'adesao_aberta', 'has_role', 'is_operator', 'meu_calendario', 'registrar_lista_espera', 'reservar_cota',
    'texto_consentimento', 'whatsapp_normalizado',
  ])
})
