import { formatarReais } from './format.js'
import { bonusEmServicos, type PlanSlug } from './plans.js'

/**
 * Tabela de referência enviada pelo João. Os preços de cada plano são os valores
 * recebidos, não uma conta em cima do desconto. A coluna Material não entra aqui.
 * A clínica não vende revitalização facial. Ela não entra na tabela.
 * Toxina botulínica e toxina masculina entram como Botox feminino e Botox masculino.
 */
export interface Procedimento {
  id: string
  nome: string
  tabela: number
  radiante: number
  suprema: number
}

export interface GrupoProcedimentos {
  id: string
  nome: string
  itens: readonly Procedimento[]
}

const injetaveis: readonly Procedimento[] = [
  { id: 'toxina-1-area', nome: 'Toxina 1 área', tabela: 399, radiante: 339, suprema: 319 },
  { id: 'preenchimento', nome: 'Preenchimento', tabela: 1097, radiante: 932, suprema: 878 },
  { id: 'toxina-botulinica', nome: 'Botox feminino', tabela: 1249, radiante: 1062, suprema: 999 },
  { id: 'toxina-masculina', nome: 'Botox masculino', tabela: 1349, radiante: 1147, suprema: 1079 },
  { id: 'toxina-full-face', nome: 'Toxina full face', tabela: 1700, radiante: 1445, suprema: 1360 },
  { id: 'bioestimulador', nome: 'Bioestimulador', tabela: 1800, radiante: 1530, suprema: 1440 },
]

const avulsos: readonly Procedimento[] = [
  { id: 'limpeza', nome: 'Limpeza de pele', tabela: 220, radiante: 187, suprema: 176 },
  { id: 'peeling', nome: 'Peeling', tabela: 249, radiante: 212, suprema: 199 },
  { id: 'mmp', nome: 'Microagulhamento', tabela: 349, radiante: 297, suprema: 279 },
  { id: 'protocolo-noiva', nome: 'Protocolo noiva', tabela: 449, radiante: 382, suprema: 359 },
  { id: 'mmp-pdrn', nome: 'Microagulhamento com PDRN', tabela: 449, radiante: 382, suprema: 359 },
  { id: 'mmp-peeling', nome: 'Microagulhamento + Peeling', tabela: 450, radiante: 383, suprema: 360 },
  { id: 'skinbooster', nome: 'Skinbooster', tabela: 499, radiante: 424, suprema: 399 },
]

export const GRUPOS_PROCEDIMENTOS: readonly GrupoProcedimentos[] = [
  { id: 'injetaveis', nome: 'Injetáveis', itens: injetaveis },
  { id: 'avulsos', nome: 'Serviços avulsos', itens: avulsos },
]

const DESTAQUE_IDS = [
  'peeling',
  'mmp',
  'limpeza',
  'toxina-botulinica',
  'toxina-masculina',
  'bioestimulador',
  'preenchimento',
] as const

const porId = new Map(GRUPOS_PROCEDIMENTOS.flatMap((grupo) => grupo.itens.map((item) => [item.id, item] as const)))

export function procedimentoPorId(id: string): Procedimento {
  const item = porId.get(id)
  if (!item) throw new Error(`Procedimento desconhecido: ${id}`)
  return item
}

export function procedimentosEmDestaque(): Procedimento[] {
  return DESTAQUE_IDS.map(procedimentoPorId)
}

export function precoNoPlano(item: Procedimento, slug: PlanSlug): number {
  return item[slug]
}

export function economia(tabela: number, preco: number): number {
  return tabela - preco
}

export function fraseEconomia(tabela: number, preco: number): string | null {
  const valor = economia(tabela, preco)
  if (valor <= 0) return null
  return `você economiza ${formatarReais(valor)}`
}

/** Procedimento feito na entrada, com a primeira mensalidade paga. */
const PROCEDIMENTO_DE_ENTRADA: Record<PlanSlug, string> = {
  suprema: 'mmp',
  radiante: 'peeling',
}

/** Combinação que cabe no crédito de cada plano, pelo preço de membro. O teste confere a soma. */
const EXEMPLO_DO_CREDITO: Record<PlanSlug, readonly string[]> = {
  suprema: ['toxina-botulinica', 'preenchimento', 'mmp', 'peeling'],
  radiante: ['toxina-botulinica', 'peeling', 'limpeza'],
}

export interface OfertaPlano {
  slug: PlanSlug
  pagaAno: number
  entradaNome: string
  entradaTabela: number
  credito: number
  bonus: number
}

export function ofertaDoPlano(plano: { slug: PlanSlug; total12: number; credito: number }): OfertaPlano {
  const entrada = procedimentoPorId(PROCEDIMENTO_DE_ENTRADA[plano.slug])
  return {
    slug: plano.slug,
    pagaAno: plano.total12,
    entradaNome: entrada.nome,
    entradaTabela: entrada.tabela,
    credito: plano.credito,
    bonus: bonusEmServicos(plano.credito, plano.total12),
  }
}

export interface ExemploDoCredito {
  itens: { id: string; nome: string; preco: number }[]
  /** Soma pelo preço de membro: é o que sai do crédito. */
  total: number
  /** A mesma lista pelo preço de tabela. */
  totalNaTabela: number
}

export function exemploDoCredito(slug: PlanSlug): ExemploDoCredito {
  const itens = EXEMPLO_DO_CREDITO[slug].map(procedimentoPorId)
  return {
    itens: itens.map((item) => ({ id: item.id, nome: item.nome, preco: precoNoPlano(item, slug) })),
    total: itens.reduce((soma, item) => soma + precoNoPlano(item, slug), 0),
    totalNaTabela: itens.reduce((soma, item) => soma + item.tabela, 0),
  }
}
