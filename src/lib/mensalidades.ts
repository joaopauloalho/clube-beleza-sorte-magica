import { DIA_PAGAMENTO } from './ciclo.js'
import { primeiroDiaDoMes, somarDias } from './datas.js'
import { CYCLE_MONTHS } from './plans.js'

/** Linha de public.pagamentos que interessa para saber quem está em dia. */
export interface PagamentoDoCiclo {
  status: string
  competencia: string | null
  created_at: string
}

/** Meses com mensalidade paga (primeiro dia de cada mês), sem repetir. */
export function mesesPagos(pagamentos: readonly PagamentoDoCiclo[]): string[] {
  const meses = pagamentos
    .filter((pagamento) => pagamento.status === 'pago')
    .map((pagamento) => primeiroDiaDoMes(pagamento.competencia ?? pagamento.created_at))
  return [...new Set(meses)].sort()
}

/** Primeiro dia de cada um dos 12 meses do ciclo. */
export function mesesDoCiclo(primeiroSorteio: string): string[] {
  return Array.from({ length: CYCLE_MONTHS }, (_, indice) => primeiroDiaDoMes(primeiroSorteio, indice))
}

export function vencimentoDoMes(mes: string): string {
  return somarDias(primeiroDiaDoMes(mes), DIA_PAGAMENTO - 1)
}

/** Meses do ciclo com o dia 5 já vencido em `hoje`. Sem calendário, nada venceu ainda. */
export function mesesVencidos(primeiroSorteio: string | null | undefined, hoje: string): string[] {
  if (!primeiroSorteio) return []
  return mesesDoCiclo(primeiroSorteio).filter((mes) => vencimentoDoMes(mes) < hoje)
}

/** Mês que um pagamento novo quita: o mais antigo do ciclo ainda em aberto. null: sem calendário ou tudo pago. */
export function mesEmAberto(primeiroSorteio: string | null | undefined, pagamentos: readonly PagamentoDoCiclo[]): string | null {
  if (!primeiroSorteio) return null
  const pagos = mesesPagos(pagamentos)
  return mesesDoCiclo(primeiroSorteio).find((mes) => !pagos.includes(mes)) ?? null
}

export type SituacaoDaMensalidade = 'em_dia' | 'aguardando_primeira' | 'em_atraso'

/**
 * Em dia: a primeira mensalidade entrou e todas as vencidas estão pagas.
 * A função mensalidades_em_dia, no banco, segue a mesma conta. O teste do repositório compara as duas.
 */
export function situacaoDaMensalidade(input: {
  pagamentos: readonly PagamentoDoCiclo[]
  primeiroSorteio: string | null | undefined
  hoje: string
}): SituacaoDaMensalidade {
  const pagos = mesesPagos(input.pagamentos)
  if (mesesVencidos(input.primeiroSorteio, input.hoje).some((mes) => !pagos.includes(mes))) return 'em_atraso'
  return pagos.length === 0 ? 'aguardando_primeira' : 'em_dia'
}

/** Situação de cada integrante, pelo calendário do grupo dela. Usada no painel e na planilha. */
export function situacoesPorMembro(input: {
  membros: readonly { id: string; grupo_id: string | null }[]
  pagamentos: readonly (PagamentoDoCiclo & { membro_id: string })[]
  calendarios: readonly { grupo_id: string; mes: number; data_prevista: string | null }[]
  hoje: string
}): Map<string, SituacaoDaMensalidade> {
  const inicios = new Map(input.calendarios.filter((linha) => linha.mes === 1).map((linha) => [linha.grupo_id, linha.data_prevista]))
  const porMembro = new Map<string, PagamentoDoCiclo[]>()
  for (const pagamento of input.pagamentos) {
    porMembro.set(pagamento.membro_id, [...(porMembro.get(pagamento.membro_id) ?? []), pagamento])
  }
  return new Map(input.membros.map((membro) => [membro.id, situacaoDaMensalidade({
    pagamentos: porMembro.get(membro.id) ?? [],
    primeiroSorteio: inicios.get(membro.grupo_id ?? ''),
    hoje: input.hoje,
  })]))
}
