import { formatarReais } from './format.js'

/**
 * Pendências que o João ainda não decidiu. Só o painel do operador pode mostrar estes textos.
 * Nas telas públicas e na área da integrante, o assunto fica de fora até a decisão.
 */
export const A_DEFINIR = {
  regulamento: '[A DEFINIR: regulamento]',
  cancelamento: '[A DEFINIR: política de cancelamento]',
  creditoSomaDesconto:
    '[A DEFINIR: o crédito soma com o desconto de membro ou é usado a preço de tabela?]',
  creditoEtapas: '[A DEFINIR: o crédito é liberado de uma vez ou em etapas?]',
  validadeCredito: '[A DEFINIR: validade do crédito]',
  servicos: '[A DEFINIR: serviços elegíveis]',
  listaServicos: '[A DEFINIR: lista de serviços]',
  gatewayCnpj: '[A DEFINIR: gateway e exigência de tempo mínimo de CNPJ para Pix Automático]',
  pixLiberacao: '[A DEFINIR: liberação do Pix Automático na AbacatePay]',
  whatsapp: '[A DEFINIR: política de mensagens no WhatsApp]',
  vinculoLead: '[A DEFINIR: vínculo de leads já existentes com a conta do membro]',
  atraso: '[A DEFINIR: regras de atraso no pagamento]',
} as const

/** Nome visível do clube. Os planos no banco continuam Beleza Essencial, Radiante e Suprema. */
export const NOME_DO_CLUBE = 'Clube Uniquas'
export const WORDMARK = 'UNIQUAS'
export const TAGLINE = 'Únicas, mas juntas.'
export const LINHA_DE_APOIO = 'Mais que um clube. Um movimento de mulheres que escolhem cuidar de si.'

export const PIX_NAO_LIBERADO = 'O Pix Automático ainda não está liberado.'

export const REGRA_SORTEIO =
  '24 pessoas por grupo · 2 sorteadas todo mês · 3 nos meses 4 e 8 · todas sorteadas até o mês 11'

/** Os dois textos de aceite são gravados pelo banco (texto_consentimento). Mudou aqui, precisa de migration nova. */
export const TEXTO_REGULAMENTO =
  `Aceito as regras publicadas do ${NOME_DO_CLUBE}: grupo fechado de 24 pessoas no mesmo plano; cobrança somente por Pix Automático e somente quando o grupo completar 24 pessoas; todo mês 2 integrantes em dia são sorteadas; nos meses 4 e 8 há um sorteio extra, com 3 sorteadas, só entre quem está em dia; quem já foi sorteada não concorre de novo; quem para de pagar sai do sorteio; todas as integrantes em dia são sorteadas até o mês 11.`

export const TEXTO_OPTIN_WHATSAPP =
  `Aceito receber mensagens de WhatsApp sobre a minha participação no ${NOME_DO_CLUBE}. Este aceite é opcional e separado do regulamento.`

export const CTA_LISTA = 'Quero entrar na lista'
export const CTA_PLANOS = 'Ver os planos'
export const CTA_PLANO = 'Quero este plano'

export const LINHA_SORTEIO =
  'É por sorteio, conforme o regulamento. O crédito só existe se você for sorteada.'

export const LINHA_CHANCE =
  'Cada mês, a chance de quem paga em dia e ainda não foi sorteada aumenta. Quem para de pagar sai do sorteio.'

/** Mensalidade e crédito vêm do plano. A frase não fixa um segundo par de números. */
export function imaginePrimeiraMensalidade(mensalidade: number, credito: number): string {
  return `Imagine pagar ${formatarReais(mensalidade)} na primeira mensalidade e poder ser sorteada no primeiro sorteio do grupo, com ${formatarReais(credito)} em crédito na clínica.`
}

export const PROMESSA_CURTA =
  'A primeira mensalidade só acontece quando o grupo de 24 fecha. Antes disso, ninguém paga.'

export const PASSOS = [
  {
    titulo: '1. Escolha o plano',
    descricao: 'Entre na lista ou reserve uma cota com os seus dados. Ninguém é cobrado neste passo.',
  },
  {
    titulo: '2. O grupo fecha com 24',
    descricao: 'As 24 pessoas ficam no mesmo plano. A vaga só existe dentro desse grupo.',
  },
  {
    titulo: '3. Pix Automático',
    descricao: 'A autorização de cobrança só é criada quando o grupo completa 24 pessoas.',
  },
  {
    titulo: '4. Sorteio mensal',
    descricao: 'Todo mês, 2 pessoas em dia podem ser sorteadas. Nos meses 4 e 8 são 3, só entre quem está em dia. Quem está em dia é sorteada até o mês 11.',
  },
] as const
