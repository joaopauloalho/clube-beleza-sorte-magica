import { DIA_SORTEIO } from './ciclo.js'
import { formatarReais } from './format.js'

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
  'O clube de beleza da clínica da Giulia Assis, em Londrina. Você paga por mês, participa dos sorteios e, quando é sorteada, recebe crédito para fazer procedimentos na clínica.'

export const PIX_NAO_LIBERADO = 'O Pix Automático ainda não está liberado.'

export const REGRA_SORTEIO =
  'Até 50 pessoas no grupo. Com o grupo cheio, são 4 ou 5 sorteadas por mês, e todas as que estão em dia são sorteadas até o mês 11.'

/** Os textos de aceite são gravados pelo banco (texto_consentimento). Mudou aqui, precisa de migration nova. */
export const TEXTO_OPTIN_WHATSAPP =
  `Aceito receber mensagens de WhatsApp sobre a minha participação no ${NOME_DO_CLUBE}. Este aceite é opcional e separado do regulamento.`

export const TEXTO_OPTIN_LISTA =
  `Quero receber no WhatsApp o aviso de abertura das vagas e as novidades do ${NOME_DO_CLUBE}. Posso sair da lista quando quiser, é só pedir por mensagem.`

export const CTA_LISTA = 'Entrar na lista'
export const CTA_VAGA = 'Reservar minha vaga'
export const CTA_PLANOS = 'Ver os planos'

export const LINHA_SORTEIO =
  'É por sorteio, conforme o regulamento. O crédito só existe se você for sorteada.'

export const LINHA_CHANCE =
  'A cada mês, a chance de quem paga em dia e ainda não foi sorteada aumenta. Com a mensalidade em atraso, ela fica fora do sorteio até regularizar.'

/** Mensalidade e crédito vêm do plano. A frase não fixa um segundo par de números. */
export function imaginePrimeiraMensalidade(mensalidade: number, credito: number): string {
  return `Imagine pagar ${formatarReais(mensalidade)} na primeira mensalidade e poder ser sorteada já no primeiro sorteio, com ${formatarReais(credito)} em crédito na clínica.`
}

export const PROMESSA_LISTA = 'Quem está na lista é avisada primeiro, no WhatsApp. Entrar não tem custo e não reserva vaga.'

export const PROMESSA_CURTA = 'Reservar a vaga não gera cobrança. A primeira mensalidade só vem quando o grupo começa.'

export const PASSOS = [
  {
    titulo: 'Entre',
    descricao: 'Escolha o plano e reserve a vaga. Nada é cobrado neste passo.',
  },
  {
    titulo: 'O grupo começa',
    descricao: 'São até 50 vagas, com Radiante e Suprema juntos. A partir de 12 pessoas, a clínica marca a data de início e avisa todo mundo.',
  },
  {
    titulo: 'Pague por mês',
    descricao: 'São 12 mensalidades, sempre no dia 5. Com a primeira paga, você já marca o procedimento de entrada.',
  },
  {
    titulo: 'Participe do sorteio',
    descricao: `Todo dia ${DIA_SORTEIO}, do mês 1 ao mês 11. Quem está em dia pode ser sorteada, e todas as que estão em dia são sorteadas até o mês 11.`,
  },
] as const

/** Como o crédito é usado, em linguagem de conversa. A regra completa está no regulamento. */
export const REGRAS_DO_CREDITO = [
  {
    titulo: 'Logo após o sorteio',
    descricao: 'Você faz um procedimento, em até 60 dias.',
  },
  {
    titulo: 'Com a 6ª mensalidade paga',
    descricao: 'O restante do crédito abre e vale por 60 dias.',
  },
  {
    titulo: 'Até o mês 12',
    descricao: 'O ano do clube fecha junto com o seu crédito. Nada passa do último dia do mês 12.',
  },
] as const
