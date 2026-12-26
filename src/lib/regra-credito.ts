import { formatarData } from './format.js'
import { maisCedo, maisTarde, primeiroDiaDoMes, somarDias, ultimoDiaDoMes } from './datas.js'
import { DIA_SORTEIO } from './ciclo.js'
import { mesesPagos, vencimentoDoMes, type PagamentoDoCiclo } from './mensalidades.js'
import { CYCLE_MONTHS } from './plans.js'

/**
 * O crédito em duas partes: um procedimento logo após o sorteio e o restante depois da 6ª mensalidade
 * paga. Cada parte vale 60 dias e nada passa do último dia do mês 12.
 * A função fase_do_credito, no banco, segue a mesma conta. O teste do repositório compara as duas.
 */
export const MENSALIDADES_PARA_O_RESTANTE = 6
export const PRAZO_DO_CREDITO_EM_DIAS = 60

export type FaseDoCredito =
  | 'antes_do_sorteio'
  | 'primeiro_procedimento'
  | 'aguardando_sexta'
  | 'restante'
  | 'vencido'

export interface SituacaoDoCredito {
  fase: FaseDoCredito
  /** Último dia para usar o que está liberado agora. */
  ate: string | null
  /** Mensalidades que faltam para liberar o restante. */
  faltam: number
}

export interface UsoDoCredito {
  status: string
  data_uso: string
}

/** Último dia do mês 12, pelo calendário do grupo. */
export function fimDoCiclo(
  calendario: readonly { mes: number; data_prevista: string | null }[],
  sorteio: { data: string; mes: number },
): string {
  const mes12 = calendario.find((linha) => linha.mes === CYCLE_MONTHS)?.data_prevista
  return mes12 ? ultimoDiaDoMes(mes12) : ultimoDiaDoMes(sorteio.data, CYCLE_MONTHS - sorteio.mes)
}

/** Dia em que a mensalidade de número `ordem` foi registrada como paga. */
export function dataDaMensalidade(pagamentos: readonly PagamentoDoCiclo[], ordem: number): string | null {
  const primeiros = new Map<string, string>()
  for (const pagamento of pagamentos) {
    if (pagamento.status !== 'pago') continue
    const mes = primeiroDiaDoMes(pagamento.competencia ?? pagamento.created_at)
    const atual = primeiros.get(mes)
    if (!atual || Date.parse(pagamento.created_at) < Date.parse(atual)) primeiros.set(mes, pagamento.created_at)
  }
  const registro = [...primeiros.values()].sort((a, b) => Date.parse(a) - Date.parse(b))[ordem - 1]
  if (!registro) return null
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(registro))
}

export function situacaoDoCredito(input: {
  dataSorteio: string
  fimDoCiclo: string
  pagamentos: readonly PagamentoDoCiclo[]
  usos: readonly UsoDoCredito[]
  data: string
}): SituacaoDoCredito {
  const { data, dataSorteio, usos } = input
  const sexta = dataDaMensalidade(input.pagamentos, MENSALIDADES_PARA_O_RESTANTE)
  const faltam = Math.max(0, MENSALIDADES_PARA_O_RESTANTE - mesesPagos(input.pagamentos).length)
  if (data < dataSorteio) return { fase: 'antes_do_sorteio', ate: null, faltam }

  if (sexta && data >= sexta) {
    const ate = maisCedo(somarDias(maisTarde(dataSorteio, sexta), PRAZO_DO_CREDITO_EM_DIAS), input.fimDoCiclo)
    return { fase: data <= ate ? 'restante' : 'vencido', ate, faltam: 0 }
  }

  const ate = maisCedo(somarDias(dataSorteio, PRAZO_DO_CREDITO_EM_DIAS), input.fimDoCiclo)
  const jaFezOPrimeiro = usos.some((uso) => uso.status === 'ativo' && (!sexta || uso.data_uso < sexta))
  if (!jaFezOPrimeiro && data <= ate) return { fase: 'primeiro_procedimento', ate, faltam }
  if (data > input.fimDoCiclo) return { fase: 'vencido', ate: input.fimDoCiclo, faltam }
  return { fase: 'aguardando_sexta', ate: null, faltam }
}

/** Fases em que um procedimento pode sair do crédito. */
export function permiteUso(fase: FaseDoCredito): boolean {
  return fase === 'primeiro_procedimento' || fase === 'restante'
}

export interface JanelaDoCredito {
  parte: 'primeiro_procedimento' | 'restante'
  de: string
  ate: string
}

/** Quando o crédito pode ser usado por quem é sorteada no mês informado e paga sempre no vencimento. */
export function janelasDoCredito(primeiroSorteio: string, mesDoSorteio: number): JanelaDoCredito[] {
  const sorteio = somarDias(primeiroDiaDoMes(primeiroSorteio, mesDoSorteio - 1), DIA_SORTEIO - 1)
  const sexta = vencimentoDoMes(primeiroDiaDoMes(primeiroSorteio, MENSALIDADES_PARA_O_RESTANTE - 1))
  const fim = ultimoDiaDoMes(primeiroSorteio, CYCLE_MONTHS - 1)
  const prazo = (inicio: string) => maisCedo(somarDias(inicio, PRAZO_DO_CREDITO_EM_DIAS), fim)
  if (sexta <= sorteio) return [{ parte: 'restante', de: sorteio, ate: prazo(sorteio) }]
  return [
    { parte: 'primeiro_procedimento', de: sorteio, ate: maisCedo(prazo(sorteio), somarDias(sexta, -1)) },
    { parte: 'restante', de: sexta, ate: prazo(sexta) },
  ]
}

/** Uma frase para a integrante e para o painel. */
export function fraseDoCredito({ fase, ate, faltam }: SituacaoDoCredito): string {
  if (fase === 'primeiro_procedimento') {
    return `Um procedimento já pode ser marcado, até ${formatarData(ate)}. O restante abre com a ${MENSALIDADES_PARA_O_RESTANTE}ª mensalidade paga.`
  }
  if (fase === 'aguardando_sexta') {
    const quantas = faltam === 1 ? 'Falta 1 mensalidade' : `Faltam ${faltam} mensalidades`
    return `O restante abre com a ${MENSALIDADES_PARA_O_RESTANTE}ª mensalidade paga. ${quantas}.`
  }
  if (fase === 'restante') return `Todo o saldo está liberado, até ${formatarData(ate)}.`
  if (fase === 'vencido') return `O prazo do crédito terminou em ${formatarData(ate)}.`
  return 'O crédito começa a valer no dia do sorteio.'
}
