import { calendarioPadrao } from './calendarioDoGrupo'
import { GROUP_SIZE } from './plans'

/** Quantas pessoas são sorteadas em cada mês, com o grupo cheio. Grupo menor tem calendário próprio. */
export const SORTEADAS_POR_MES: readonly number[] = calendarioPadrao(GROUP_SIZE)
