import { PIX_NAO_LIBERADO } from '../../src/lib/copy.js'

export interface DecisaoCobranca {
  cobrar: boolean
  motivo: 'grupo_nao_iniciado' | 'pix_nao_liberado' | 'liberado'
  aviso: string | null
}

/**
 * A AbacatePay só é chamada com a flag ligada e o grupo já iniciado pelo operador.
 * Flag ausente ou diferente de "true" conta como desligada.
 */
export function decidirCobranca(input: { grupoIniciado: boolean; pixAutomaticoLigado: boolean }): DecisaoCobranca {
  if (!input.grupoIniciado) {
    return {
      cobrar: false,
      motivo: 'grupo_nao_iniciado',
      aviso: 'Ninguém é cobrado antes de o grupo começar. A clínica avisa a data.',
    }
  }
  if (!input.pixAutomaticoLigado) {
    return {
      cobrar: false,
      motivo: 'pix_nao_liberado',
      aviso: PIX_NAO_LIBERADO,
    }
  }
  return { cobrar: true, motivo: 'liberado', aviso: null }
}

export function pixAutomaticoLigado(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ABACATEPAY_PIX_AUTOMATICO_ENABLED === 'true'
}

export interface ProdutoAssinaturaInput {
  externalId: string
  nome: string
  precoCentavos: number
}

/** O preço faz parte do identificador: valor novo é produto novo, e o antigo nunca é reaproveitado. */
export function idDoProduto(slug: string, mensalidade: number): string {
  return `clube-uniquas-${slug}-mensal-${mensalidade}`
}

/** Produto mensal, sem trialDays. Cupom não entra em Pix. */
export function corpoProdutoMensal(input: ProdutoAssinaturaInput): Record<string, unknown> {
  return {
    externalId: input.externalId,
    name: input.nome,
    price: input.precoCentavos,
    currency: 'BRL',
    cycle: 'MONTHLY',
  }
}

export interface AssinaturaPixInput {
  productId: string
  externalId: string
  customerId: string
  completionUrl: string
  returnUrl: string
}

/**
 * Checkout de assinatura. A assinatura subs_ só existe depois do pagamento
 * (webhook subscription.completed). Um produto, somente PIX, sem cupom e sem trial.
 */
export function corpoAssinaturaPix(input: AssinaturaPixInput): Record<string, unknown> {
  return {
    items: [{ id: input.productId, quantity: 1 }],
    methods: ['PIX'],
    externalId: input.externalId,
    customerId: input.customerId,
    completionUrl: input.completionUrl,
    returnUrl: input.returnUrl,
  }
}

export function corpoCliente(input: {
  nome: string
  email: string
  cpf: string
  celular: string
}): Record<string, unknown> {
  return {
    name: input.nome,
    email: input.email,
    taxId: input.cpf,
    cellphone: input.celular,
  }
}
