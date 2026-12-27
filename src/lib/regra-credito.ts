import { formatarData } from './format.js'
import { somarMeses } from './datas.js'

/**
 * O crédito inteiro pode ser usado a partir do dia do sorteio. O prazo é um só para o grupo: até 1 ano
 * depois do primeiro sorteio. A mensalidade em dia é conferida à parte.
 * A função fase_do_credito, no banco, segue a mesma conta. O teste do repositório compara as duas.
 */
export type FaseDoCredito = 'antes_do_sorteio' | 'liberado' | 'vencido'

export interface SituacaoDoCredito {
  fase: FaseDoCredito
  /** Último dia para usar o crédito. */
  ate: string
}

/** Último dia para usar o crédito: 1 ano depois do primeiro sorteio do grupo, igual para todas. */
export function fimDoCredito(
  calendario: readonly { mes: number; data_prevista: string | null }[],
  sorteio: { data: string; mes: number },
): string {
  const primeiroSorteio = calendario.find((linha) => linha.mes === 1)?.data_prevista
  return primeiroSorteio ? somarMeses(primeiroSorteio, 12) : somarMeses(sorteio.data, 13 - sorteio.mes)
}

export function situacaoDoCredito({ dataSorteio, fimDoCredito: ate, data }: {
  dataSorteio: string
  fimDoCredito: string
  data: string
}): SituacaoDoCredito {
  if (data < dataSorteio) return { fase: 'antes_do_sorteio', ate }
  return { fase: data > ate ? 'vencido' : 'liberado', ate }
}

/** Uma frase para a integrante e para o painel. */
export function fraseDoCredito({ fase, ate }: SituacaoDoCredito): string {
  if (fase === 'liberado') return `Todo o saldo está liberado, até ${formatarData(ate)}.`
  if (fase === 'vencido') return `O prazo do crédito terminou em ${formatarData(ate)}.`
  return 'O crédito começa a valer no dia do sorteio.'
}
