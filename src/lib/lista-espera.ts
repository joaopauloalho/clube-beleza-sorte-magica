/** Origens aceitas no link da lista (?origem=...). Qualquer outra vira "site". O banco confere a mesma lista. */
export const ORIGENS = {
  site: 'Site',
  'sorteio-instagram': 'Sorteio do Instagram',
  instagram: 'Instagram',
  anuncio: 'Anúncio',
  parceiro: 'Parceiro',
  clinica: 'Clínica',
} as const

export type Origem = keyof typeof ORIGENS

export function origemConhecida(valor: string | null | undefined): Origem {
  const chave = (valor ?? '').trim().toLowerCase()
  return Object.keys(ORIGENS).includes(chave) ? (chave as Origem) : 'site'
}

export const ETAPAS = {
  na_lista: 'Na lista',
  conversando: 'Conversando',
  assinou: 'Assinou',
  agora_nao: 'Agora não',
} as const

export type Etapa = keyof typeof ETAPAS

export const MOTIVOS_AGORA_NAO = {
  preco: 'Preço',
  tempo: 'Falta de tempo',
  medo: 'Medo ou dúvida',
  saiu: 'Pediu para sair da lista',
  outro: 'Outro motivo',
} as const

export type MotivoAgoraNao = keyof typeof MOTIVOS_AGORA_NAO

/**
 * Aceita "@nome", "nome" ou o link do perfil e devolve só o nome de usuário.
 * Vazio devolve null (o campo é opcional). Inválido devolve undefined.
 */
export function normalizarInstagram(valor: string | null | undefined): string | null | undefined {
  const usuario = (valor ?? '')
    .trim()
    .toLowerCase()
    .replace(/^(https?:\/\/)?((www|m)\.)?instagram\.com\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@+/, '')
    .trim()
  if (!(valor ?? '').trim()) return null
  return /^[a-z0-9._]{1,30}$/.test(usuario) ? usuario : undefined
}
