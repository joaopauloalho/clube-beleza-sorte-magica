import { formatarReais } from './format.js'

export type PlanSlug = 'suprema' | 'radiante'

export interface Plan {
  slug: PlanSlug
  /** Nome gravado na linha ativa de public.planos. */
  nome: string
  mensalidade: number
  total12: number
  credito: number
  /** Fração da coluna bonus_clinica_pct. O bônus em reais da tela é credito − total12. */
  bonusClinica: number
  /** Desconto do preço de membro, durante os 12 meses, com a mensalidade em dia. */
  precoMembro: number
  destaque: boolean
}

/** Máximo de vagas do grupo único. O grupo pode começar com menos (TAMANHO_MINIMO_DO_GRUPO). */
export const GROUP_SIZE = 50
export const CYCLE_MONTHS = 12

/**
 * Fonte única dos dois planos à venda, do principal para o de entrada.
 * As linhas ativas de public.planos são as da migration 20261226180000. O Essencial e os preços
 * antigos continuam lá, inativos, para quem assinou antes.
 */
export const PLANS: readonly Plan[] = [
  {
    slug: 'suprema',
    nome: 'Beleza Suprema',
    mensalidade: 149,
    total12: 1788,
    credito: 2400,
    bonusClinica: 0.34,
    precoMembro: 0.2,
    destaque: true,
  },
  {
    slug: 'radiante',
    nome: 'Beleza Radiante',
    mensalidade: 99,
    total12: 1188,
    credito: 1500,
    bonusClinica: 0.26,
    precoMembro: 0.15,
    destaque: false,
  },
] as const

export function getPlanBySlug(slug: string | null | undefined): Plan | undefined {
  return PLANS.find((plan) => plan.slug === slug)
}

export function precoEmCentavos(reais: number): number {
  return Math.round(reais * 100)
}

/** Crédito do plano menos o que a pessoa paga nas 12 mensalidades. */
export function bonusEmServicos(credito: number, total12: number): number {
  return credito - total12
}

const DIAS_NO_MES = 30

/**
 * Mensalidade dividida por 30.
 * Valor exato no centavo sai como preço. Se o valor real fica a até cinco centavos
 * do décimo seguinte, a frase diz "menos de" esse décimo. Nos outros casos, arredonda ao centavo.
 */
export function frasePorDia(mensalidade: number): string {
  const dia = mensalidade / DIAS_NO_MES
  const centavos = Math.round((dia + Number.EPSILON) * 100) / 100
  const exatoNoCentavo = Math.abs(dia * 100 - Math.round(dia * 100)) < 1e-6
  if (exatoNoCentavo) return `${formatarReais(centavos)} por dia`
  const proximoDecimo = Math.ceil((dia - 1e-9) * 10) / 10
  if (proximoDecimo - dia > 0 && proximoDecimo - dia <= 0.05) {
    return `menos de ${formatarReais(proximoDecimo)} por dia`
  }
  return `${formatarReais(centavos)} por dia`
}
