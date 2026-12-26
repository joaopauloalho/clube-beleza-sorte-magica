import { calendarioPadrao } from './calendarioDoGrupo'
import { GROUP_SIZE } from './plans'

/** Quantas pessoas são sorteadas em cada mês, com o grupo cheio. Grupo menor tem calendário próprio. */
export const SORTEADAS_POR_MES: readonly number[] = calendarioPadrao(GROUP_SIZE)

export const MESES_DO_CICLO = SORTEADAS_POR_MES.length

export interface EstadoDoMes {
  mes: number
  /** Já sorteadas em meses anteriores. */
  antes: number
  /** Sorteadas neste mês. */
  noMes: number
  /** Concorrem neste mês: quem está em dia e ainda não foi sorteada, se ninguém saiu do grupo. */
  concorrem: number
  /** Chance de quem concorre ser sorteada neste mês, de 0 a 1. */
  chance: number
}

export function estadoDoMes(mes: number): EstadoDoMes {
  if (!Number.isInteger(mes) || mes < 1 || mes > MESES_DO_CICLO) {
    throw new Error(`Mês do ciclo inválido: ${mes}`)
  }
  const antes = SORTEADAS_POR_MES.slice(0, mes - 1).reduce((soma, n) => soma + n, 0)
  const noMes = SORTEADAS_POR_MES[mes - 1]
  const concorrem = GROUP_SIZE - antes
  const chance = noMes === 0 || concorrem <= 0 ? 0 : noMes / concorrem
  return { mes, antes, noMes, concorrem, chance }
}

/** "4 ou 5": as quantidades que aparecem no calendário, fora os meses sem sorteio. */
export function quantidadesPorMes(calendario: readonly number[]): string {
  return [...new Set(calendario.filter((n) => n > 0))].sort((a, b) => a - b).join(' ou ')
}
