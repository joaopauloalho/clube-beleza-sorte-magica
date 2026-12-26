import type { SituacaoDaMensalidade } from './mensalidades.js'

export type FiltroDaTela = 'todas' | 'em_dia' | 'atraso' | 'sorteadas' | 'canceladas'

export interface LinhaFiltravel {
  grupo_id: string
  status: string
  mensalidade: SituacaoDaMensalidade
  data_contemplacao: string | null
  nome: string
}

export function sorteadaDaLinha(status: string, dataContemplacao: string | null): boolean {
  return status === 'sorteado' || Boolean(dataContemplacao)
}

/** Reserva feita, com o grupo ainda por começar. */
export function vagaReservada(status: string): boolean {
  return status === 'aguardando_grupo' || status === 'aguardando_pix'
}

export function rotuloSituacao(status: string, mensalidade: SituacaoDaMensalidade, sorteada: boolean): string {
  if (status === 'cancelado') return 'Cancelada'
  if (vagaReservada(status)) return 'Vaga reservada'
  if (mensalidade === 'aguardando_primeira') return 'Aguardando a 1ª mensalidade'
  if (sorteada) return mensalidade === 'em_dia' ? 'Sorteada' : 'Sorteada, em atraso'
  return mensalidade === 'em_dia' ? 'Em dia' : 'Em atraso'
}

/** Mesmo recorte na lista de integrantes do painel e na planilha. */
export function filtrarIntegrantes<T extends LinhaFiltravel>(
  linhas: readonly T[],
  grupoId: string,
  filtro: FiltroDaTela,
  busca: string,
): T[] {
  const termo = busca.trim().toLowerCase()
  return linhas.filter((linha) => linha.grupo_id === grupoId).filter((linha) => {
    const sorteada = sorteadaDaLinha(linha.status, linha.data_contemplacao)
    const participa = linha.status !== 'cancelado' && !vagaReservada(linha.status)
    if (filtro === 'em_dia' && !(participa && linha.mensalidade === 'em_dia')) return false
    if (filtro === 'atraso' && !(participa && linha.mensalidade === 'em_atraso')) return false
    if (filtro === 'sorteadas' && !sorteada) return false
    if (filtro === 'canceladas' && linha.status !== 'cancelado') return false
    return !termo || linha.nome.toLowerCase().includes(termo)
  })
}

export function rotuloMesDoCiclo(ultimoMesSorteado: number | null, cobrancaIniciadaEm: string | null): string {
  const ultimo = ultimoMesSorteado ?? 0
  if (!cobrancaIniciadaEm && ultimo === 0) return 'Ciclo ainda não começou'
  if (ultimo >= 12) return 'Ciclo encerrado'
  return `Mês ${ultimo + 1} de 12`
}

export function rotuloStatusGrupo(status: string | null): string {
  if (status === 'aberto') return 'Vagas abertas'
  if (status === 'completo') return 'Vagas fechadas'
  return status || 'Sem status'
}
