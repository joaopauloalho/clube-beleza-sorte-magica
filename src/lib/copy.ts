import { formatarReaisCurto } from './format.js'

/**
 * Pendências que o João ainda não decidiu. Só o painel do operador pode mostrar estes textos.
 * Nas telas públicas e na área da integrante, o assunto fica de fora até a decisão.
 */
export const A_DEFINIR = {
  cancelamento: '[A DEFINIR: política de cancelamento]',
  listaServicos: '[A DEFINIR: lista de serviços]',
  gatewayCnpj: '[A DEFINIR: gateway e exigência de tempo mínimo de CNPJ para Pix Automático]',
  pixLiberacao: '[A DEFINIR: liberação do Pix Automático na AbacatePay]',
} as const

/** Nome visível do clube. Os planos no banco continuam Beleza Radiante e Beleza Suprema. */
export const NOME_DO_CLUBE = 'Clube Uniquas'
export const TITULO_DO_SITE = `${NOME_DO_CLUBE} | Clube de beleza em Londrina`
export const TAGLINE = 'Únicas, mas juntas.'
export const LINHA_DE_APOIO =
  'Um ano inteiro bem cuidada, em parcelas que cabem no bolso.'

export const PIX_NAO_LIBERADO = 'O Pix Automático ainda não está liberado.'

export const REGRA_SORTEIO =
  'Até 50 pessoas no grupo. Com o grupo cheio, são 4 ou 5 sorteadas por mês, e todas as que estão em dia são sorteadas até o mês 11.'

/** Os textos de aceite são gravados pelo banco (texto_consentimento). Mudou aqui, precisa de migration nova. */
export const TEXTO_OPTIN_WHATSAPP =
  `Aceito receber mensagens de WhatsApp sobre a minha participação no ${NOME_DO_CLUBE}. Este aceite é opcional e separado do regulamento.`

export const TEXTO_OPTIN_LISTA =
  `Quero receber no WhatsApp o aviso de abertura das vagas e as novidades do ${NOME_DO_CLUBE}. Posso sair da lista quando quiser, é só pedir por mensagem.`

export const CTA_LISTA = 'Quero fazer parte'
export const CTA_VAGA = 'Reservar minha vaga'
export const CTA_PLANOS = 'Ver os planos'

export const LINHA_SORTEIO =
  'É por sorteio, conforme o regulamento. O crédito só existe se você for sorteada.'

export const LINHA_CHANCE =
  'A cada mês, a chance de quem paga em dia e ainda não foi sorteada aumenta. Com a mensalidade em atraso, ela fica fora do sorteio até regularizar.'

/** Quanto ela recebe além do que paga no ano, em número redondo: perto do próximo é "quase", senão é "mais de". */
export function fraseAMais(valor: number): string {
  const passo = valor < 500 ? 100 : 500
  const acima = Math.ceil(valor / passo) * passo
  return acima - valor <= passo / 10
    ? `Quase ${formatarReaisCurto(acima)} além do que você paga`
    : `Mais de ${formatarReaisCurto(acima - passo)} além do que você paga`
}

/** Mensalidade dividida por 30 dias, no real de cima. */
export function frasePorDia(mensalidade: number): string {
  return `Menos de ${formatarReaisCurto(Math.floor(mensalidade / 30) + 1)} por dia`
}

export const PRAZO_DO_CREDITO = 'até 1 ano depois do primeiro sorteio do grupo'

export const PROMESSA_LISTA = 'Quem está na lista é avisada primeiro, no WhatsApp. Entrar não tem custo e não reserva vaga.'

export const PROMESSA_CURTA = 'Reservar a vaga não gera cobrança. A primeira mensalidade só vem quando o grupo começa.'

export const PASSOS = [
  { titulo: 'Entre', descricao: 'Nada é cobrado antes de o grupo começar.' },
  { titulo: 'Pegue seu presente', descricao: 'Pagou a primeira mensalidade, é seu.' },
  { titulo: 'Seja sorteada', descricao: 'Tem sorteio todo mês, até todas que pagam em dia receberem.' },
  { titulo: 'Use como quiser', descricao: 'O crédito inteiro de uma vez ou aos poucos.' },
] as const
