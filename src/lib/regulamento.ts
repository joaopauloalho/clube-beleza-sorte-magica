import { DIA_PAGAMENTO, DIA_SORTEIO } from './ciclo.js'
import { NOME_DO_CLUBE } from './copy.js'
import { formatarData, formatarReais } from './format.js'

/**
 * Regulamento do clube. O texto inteiro é gravado no aceite de cada adesão pelo banco
 * (texto_consentimento). Mudou aqui, precisa de versão nova e de migration nova; o teste do
 * repositório compara os dois. Preço e crédito não entram: eles vão no aceite do plano escolhido.
 */
export const VERSAO_REGULAMENTO = '2026-12-27'

export interface SecaoDoRegulamento {
  id: string
  titulo: string
  itens: readonly string[]
}

export const REGULAMENTO: readonly SecaoDoRegulamento[] = [
  {
    id: 'grupo',
    titulo: 'O grupo',
    itens: [
      'O grupo é único e tem no máximo 50 integrantes. Radiante e Suprema ficam juntos, sem divisão de vagas por plano.',
      'O grupo pode começar com quem entrou, a partir de 12 integrantes. A clínica avisa a data de início e o calendário dos sorteios antes da primeira mensalidade.',
      'Reservar a vaga não gera cobrança. Ninguém paga antes de o grupo começar.',
    ],
  },
  {
    id: 'mensalidades',
    titulo: 'As mensalidades',
    itens: [
      `São 12 mensalidades, uma por mês, com vencimento no dia ${DIA_PAGAMENTO}.`,
      'Quem é sorteada continua pagando até a 12ª mensalidade.',
    ],
  },
  {
    id: 'sorteio',
    titulo: 'O sorteio',
    itens: [
      `Há um sorteio por mês, no dia ${DIA_SORTEIO}, do mês 1 ao mês 11. No mês 12 não há sorteio.`,
      'Participa quem está com as mensalidades em dia e ainda não foi sorteada.',
      'A quantidade de sorteadas acompanha o tamanho do grupo. Com 50 integrantes, são 4 ou 5 por mês.',
      'Todas as integrantes em dia são sorteadas até o mês 11.',
    ],
  },
  {
    id: 'credito',
    titulo: 'O crédito',
    itens: [
      'Cada sorteada recebe o crédito do seu plano, para usar em procedimentos da clínica pelo preço de membro.',
      'O crédito inteiro pode ser usado a partir do dia do sorteio, de uma vez ou aos poucos.',
      'O crédito pode ser usado até 1 ano depois do primeiro sorteio do grupo. A data é a mesma para todas, em qualquer mês em que tenham sido sorteadas.',
      'Depois dessa data, o saldo que não foi usado deixa de valer.',
      'No Suprema, o crédito pode ser dividido com outra pessoa. No Radiante, o uso é só da titular.',
    ],
  },
  {
    id: 'desconto',
    titulo: 'O desconto e o presente de boas-vindas',
    itens: [
      'O desconto do plano vale durante os 12 meses, sobre a tabela da clínica, no que for feito fora do crédito.',
      'Com a primeira mensalidade paga, a integrante recebe o presente de boas-vindas: um peeling no Radiante ou um microagulhamento no Suprema, com horário marcado.',
    ],
  },
  {
    id: 'atraso',
    titulo: 'Em caso de atraso',
    itens: [
      'Sorteio, crédito e desconto só valem com a mensalidade em dia. Em atraso, a integrante fica fora do sorteio, o crédito fica bloqueado e vale o preço de tabela, até regularizar.',
      'O prazo do crédito não para de contar nesse período.',
    ],
  },
  {
    id: 'avaliacao',
    titulo: 'A avaliação',
    itens: ['Todo procedimento passa antes por uma avaliação na clínica.'],
  },
]

/** O que fica gravado no aceite. */
export const TEXTO_REGULAMENTO =
  `Li e aceito o regulamento do ${NOME_DO_CLUBE}, versão de ${formatarData(VERSAO_REGULAMENTO)}. ` +
  REGULAMENTO.map((secao) => `${secao.titulo}: ${secao.itens.join(' ')}`).join(' ')

/** Os valores do plano entram no aceite da adesão, junto com o regulamento. */
export function textoDoPlanoEscolhido(plano: {
  nome: string
  mensalidade: number
  credito: number
  desconto: number
}): string {
  return `Plano escolhido: ${plano.nome}, com 12 mensalidades de ${formatarReais(plano.mensalidade)}, ` +
    `crédito de ${formatarReais(plano.credito)} no sorteio e ${Math.round(plano.desconto * 100)}% de desconto.`
}
