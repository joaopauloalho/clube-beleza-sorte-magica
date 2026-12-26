import { z } from 'zod'
import { normalizarInstagram } from './lista-espera.js'
import { PLANS, type PlanSlug } from './plans.js'

export const SLUGS = PLANS.map((plan) => plan.slug) as [PlanSlug, ...PlanSlug[]]

export function apenasDigitos(valor: string): string {
  return valor.replace(/\D/g, '')
}

export function normalizarWhatsapp(valor: string): string {
  let digitos = apenasDigitos(valor)
  if (digitos.startsWith('55') && digitos.length >= 12) digitos = digitos.slice(2)
  return digitos
}

export function whatsappValido(valor: string): boolean {
  return /^[1-9]{2}9\d{8}$/.test(normalizarWhatsapp(valor))
}

export function maskWhatsApp(value: string): string {
  const digits = normalizarWhatsapp(value).slice(0, 11)
  if (digits.length <= 2) return digits.length ? `(${digits}` : ''
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

export function maskCPF(value: string): string {
  const digits = apenasDigitos(value).slice(0, 11)
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`
}

/** Dígitos verificadores do CPF. Rejeita sequência repetida. */
export function cpfValido(valor: string): boolean {
  const digitos = apenasDigitos(valor)
  if (!/^\d{11}$/.test(digitos)) return false
  if (/^(\d)\1{10}$/.test(digitos)) return false

  const calcular = (tamanho: number) => {
    let soma = 0
    for (let i = 0; i < tamanho; i += 1) {
      soma += Number(digitos[i]) * (tamanho + 1 - i)
    }
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }

  return calcular(9) === Number(digitos[9]) && calcular(10) === Number(digitos[10])
}

const whatsappSchema = z
  .string()
  .refine(whatsappValido, 'Informe um WhatsApp com DDD. Exemplo: (43) 98888-7777')

const cpfSchema = z.string().refine(cpfValido, 'CPF inválido')

/** A lista só guarda contato. O regulamento é aceito na adesão. */
export const listaEsperaSchema = z.object({
  nome: z.string().trim().min(3, 'Escreva seu nome, com pelo menos 3 letras').max(120, 'Use até 120 letras no nome'),
  whatsapp: whatsappSchema,
  instagram: z
    .string()
    .refine((valor) => normalizarInstagram(valor) !== undefined, 'Confira o @ do Instagram ou deixe em branco'),
  autorizou: z.literal(true, { error: 'Marque a autorização: é por WhatsApp que a clínica avisa a abertura das vagas' }),
})

export type ListaEsperaInput = z.infer<typeof listaEsperaSchema>

export const adesaoSchema = z.object({
  plano: z.enum(SLUGS, { error: 'Selecione um plano' }),
  nome: z.string().trim().min(3, 'Nome deve ter pelo menos 3 caracteres').max(120, 'Use até 120 letras no nome'),
  email: z.string().trim().email('E-mail inválido').max(160, 'Use até 160 caracteres no e-mail'),
  senha: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(72, 'Use até 72 caracteres na senha'),
  cpf: cpfSchema,
  whatsapp: whatsappSchema,
  aceitouRegulamento: z.literal(true, { error: 'É preciso aceitar o regulamento.' }),
  optInWhatsapp: z.boolean(),
})

export type AdesaoInput = z.infer<typeof adesaoSchema>

/** A primeira mensagem de cada campo, para mostrar ao lado dele. */
export function errosPorCampo(erro: z.ZodError): Record<string, string> {
  const erros: Record<string, string> = {}
  for (const { path, message } of erro.issues) {
    const campo = String(path[0])
    if (!erros[campo]) erros[campo] = message
  }
  return erros
}
