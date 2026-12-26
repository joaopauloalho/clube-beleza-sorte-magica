import { ULTIMO_MES_COM_SORTEIO } from './calendarioDoGrupo.js'

export interface MembroParaSorteio {
  id: string
  cota: number
  emDia: boolean
  jaSorteado: boolean
  status: string
}

export interface Elegivel {
  membroId: string
  cota: number
}

/**
 * Em dia, ainda não sorteada e com adesão ativa.
 * Quem parou de pagar fica com emDia falso ou status diferente de ativo e sai.
 */
export function filtrarElegiveis(membros: readonly MembroParaSorteio[]): Elegivel[] {
  return membros
    .filter((membro) => membro.emDia && !membro.jaSorteado && membro.status === 'ativo')
    .map((membro) => ({ membroId: membro.id, cota: membro.cota }))
    .sort((a, b) => a.cota - b.cota)
}

/**
 * Quantas saem no mês: o que o calendário do grupo prevê, sem passar de quem concorre.
 * No mês 11 saem todas as que restam em dia. A função aplicar_sorteio, no banco, confere a mesma conta.
 */
export function quantidadeDoMes(mes: number, prevista: number, concorrem: number): number {
  if (mes === ULTIMO_MES_COM_SORTEIO) return concorrem
  return Math.max(0, Math.min(prevista, concorrem))
}

/** `acaso` devolve um número de 0 (incluído) a 1 (fora), como Math.random. */
export function sortear(elegiveis: readonly Elegivel[], quantidade: number, acaso: () => number): Elegivel[] {
  const pool = [...elegiveis]
  const sorteados: Elegivel[] = []
  while (sorteados.length < quantidade && pool.length > 0) {
    sorteados.push(...pool.splice(Math.floor(acaso() * pool.length), 1))
  }
  return sorteados
}
