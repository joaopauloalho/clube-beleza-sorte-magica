import { chanceDoMes } from './calendarioDoGrupo'
import type { Contato } from './contatos'
import { sorteadaDaLinha, vagaReservada } from './lista-operador'
import type { SituacaoDaMensalidade } from './mensalidades'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function nomeDoMes(indiceDe0a11: number): string {
  return MESES[((indiceDe0a11 % 12) + 12) % 12]
}

/** Nome do mês de uma data AAAA-MM-DD, sem passar por fuso. */
export function mesDaData(data: string): string {
  return nomeDoMes(Number(data.slice(5, 7)) - 1)
}

/** "fevereiro de 2027" */
export function mesPorExtenso(data: string): string {
  return `${mesDaData(data)} de ${data.slice(0, 4)}`
}

export function formatarPercentual(fracao: number): string {
  if (!Number.isFinite(fracao) || fracao <= 0) return '0%'
  const valor = Math.round(fracao * 1000) / 10
  return `${String(valor).replace('.', ',')}%`
}

export interface MembroResumo {
  status: string
  mensalidade: SituacaoDaMensalidade
  data_contemplacao: string | null
}

export interface ResumoDoGrupo {
  /** Vagas ocupadas: todas menos as canceladas. */
  ocupadas: number
  emDia: number
  aguardandoPrimeira: number
  emAtraso: number
  canceladas: number
  sorteadas: number
  concorrem: number
}

/** Quem concorre: ativa, em dia e ainda não sorteada. Em atraso fica fora até regularizar. */
export function resumirGrupo(membros: readonly MembroResumo[]): ResumoDoGrupo {
  const sorteada = (m: MembroResumo) => sorteadaDaLinha(m.status, m.data_contemplacao)
  const participam = membros.filter((m) => m.status !== 'cancelado' && !vagaReservada(m.status))
  const com = (situacao: SituacaoDaMensalidade) => participam.filter((m) => m.mensalidade === situacao)
  return {
    ocupadas: membros.filter((m) => m.status !== 'cancelado').length,
    emDia: com('em_dia').length,
    aguardandoPrimeira: com('aguardando_primeira').length,
    emAtraso: com('em_atraso').length,
    canceladas: membros.filter((m) => m.status === 'cancelado').length,
    sorteadas: membros.filter(sorteada).length,
    concorrem: com('em_dia').filter((m) => !sorteada(m)).length,
  }
}

export function chanceDoProximoSorteio(sorteadas: number, concorrem: number): string {
  return formatarPercentual(chanceDoMes(sorteadas, concorrem))
}

export function linkWhatsapp(whatsapp: string | null | undefined, texto: string): string | null {
  let digitos = (whatsapp ?? '').replace(/\D/g, '')
  if (digitos.startsWith('55') && digitos.length >= 12) digitos = digitos.slice(2)
  if (!/^[1-9]{2}9\d{8}$/.test(digitos)) return null
  return `https://wa.me/55${digitos}?text=${encodeURIComponent(texto)}`
}

/** O número da integrante no grupo, como aparece no sorteio: 07. */
export function numeroDaVaga(numero: number | null | undefined): string {
  return numero == null ? '—' : String(numero).padStart(2, '0')
}

export function primeiroNome(nome: string | null | undefined): string {
  return (nome ?? '').trim().split(/\s+/)[0] ?? ''
}

/** Abertura de toda mensagem de WhatsApp que sai do painel. */
export function saudacao(nome: string | null | undefined): string {
  return `Oi, ${primeiroNome(nome)}! Aqui é a Giulia, do Clube Uniquas.`
}

/** Com vagas abertas, a mensagem leva o link da adesão. A apresentação é só para quem ainda não conversou. */
export function mensagemDaLista(
  { nome, etapa, temVaga }: Pick<Contato, 'nome' | 'etapa' | 'temVaga'>,
  linkDaAdesao: string | null,
): string {
  if (temVaga) return saudacao(nome)
  if (linkDaAdesao) {
    return `${saudacao(nome)} As vagas do grupo abriram, e este é o link para reservar a sua: ${linkDaAdesao} Qualquer dúvida, me chama por aqui.`
  }
  return etapa === 'na_lista' ? `${saudacao(nome)} Vi que você entrou na lista de espera. Posso te contar como funciona?` : saudacao(nome)
}

/** Mensagem do dia do sorteio para quem ainda não pagou. Tom de aviso, sem pressão. */
export function mensagemUltimaCobranca(nome: string, mensalidadeFormatada: string, mesDoSorteio: string): string {
  return (
    `${saudacao(nome)} ` +
    `Hoje à noite é o sorteio de ${mesDoSorteio} e a mensalidade de ${mensalidadeFormatada} ainda não apareceu por aqui. ` +
    `Se você já pagou, me manda o comprovante que eu confiro. Se ainda não, me avisa que eu te passo o Pix e você entra no sorteio de hoje.`
  )
}

/** Lembrete para os outros dias do mês, com a mensalidade a vencer ou já vencida. */
export function mensagemDeLembrete(nome: string, mensalidadeFormatada: string, mes: string, vencimento: string): string {
  return (
    `${saudacao(nome)} ` +
    `Passando para lembrar da mensalidade de ${mes}, de ${mensalidadeFormatada}, com vencimento em ${vencimento}. ` +
    `Se você já pagou, me manda o comprovante que eu confiro. Se ainda não, me avisa que eu te passo o Pix.`
  )
}

/** Texto do Canal: só o número de cada sorteada, nunca nome. */
export function textoDoCanal(mesDoSorteio: string, numeros: readonly number[], sorteadas: number, concorreram: number): string {
  const lista = [...numeros].sort((a, b) => a - b).map(numeroDaVaga).join(', ')
  return (
    `Sorteio de ${mesDoSorteio}, Clube Uniquas.\n` +
    `Números sorteados: ${lista}.\n` +
    `Chance do mês: ${sorteadas} entre ${concorreram} em dia (${chanceDoProximoSorteio(sorteadas, concorreram)}).\n` +
    `O crédito só existe se você for sorteada.`
  )
}
