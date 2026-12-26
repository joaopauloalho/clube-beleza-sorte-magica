import { CYCLE_MONTHS, PLANS, type Plan, type PlanSlug } from './plans'

export interface PlanoPublico {
  slug: PlanSlug
  nome: string
  nomeCurto: string
  mensalidade: number
  total12: number
  credito: number
  desconto: number
  destaque: boolean
}

export function nomeCurtoDoPlano(nome: string): string {
  return nome.replace(/^Beleza\s+/, '')
}

function dePlano(plano: Plan): PlanoPublico {
  return {
    slug: plano.slug,
    nome: plano.nome,
    nomeCurto: nomeCurtoDoPlano(plano.nome),
    mensalidade: plano.mensalidade,
    total12: plano.total12,
    credito: plano.credito,
    desconto: plano.precoMembro,
    destaque: plano.destaque,
  }
}

export function planosCanonicos(): PlanoPublico[] {
  return PLANS.map(dePlano)
}

export function maiorCredito(planos: readonly PlanoPublico[]): number {
  return Math.max(...planos.map((plano) => plano.credito))
}

export interface LinhaPlano {
  nome: string
  slug: string | null
  preco: number | string
  credito_sorteio: number | string
  preco_membro_pct: number | string | null
  destaque: boolean | null
}

/** Linha ativa de public.planos no formato da tela. Linha incompleta fica com o valor do código. */
function daLinha(linha: LinhaPlano | undefined, plano: Plan): PlanoPublico {
  const mensalidade = Number(linha?.preco)
  const credito = Number(linha?.credito_sorteio)
  const desconto = Number(linha?.preco_membro_pct) / 100
  if (!linha || !(mensalidade > 0) || !(credito > 0) || !(desconto > 0)) return dePlano(plano)
  return {
    slug: plano.slug,
    nome: linha.nome,
    nomeCurto: nomeCurtoDoPlano(linha.nome),
    mensalidade,
    total12: mensalidade * CYCLE_MONTHS,
    credito,
    desconto,
    destaque: Boolean(linha.destaque),
  }
}

/** Os planos à venda, na ordem de PLANS. */
export function planosDoBanco(linhas: readonly LinhaPlano[]): PlanoPublico[] {
  return PLANS.map((plano) => daLinha(linhas.find((linha) => linha.slug === plano.slug), plano))
}

/** Lê os planos ativos de public.planos. Sem banco ou com erro, usa o catálogo do código. */
export async function carregarPlanosPublicos(): Promise<PlanoPublico[]> {
  const { supabase, supabaseConfigured } = await import('./supabase')
  if (!supabaseConfigured) return planosCanonicos()
  const { data, error } = await supabase
    .from('planos')
    .select('nome, slug, preco, credito_sorteio, preco_membro_pct, destaque')
    .eq('ativo', true)
  if (error || !data) return planosCanonicos()
  return planosDoBanco(data as LinhaPlano[])
}
