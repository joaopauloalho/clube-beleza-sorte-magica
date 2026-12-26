import { ETAPAS, MOTIVOS_AGORA_NAO, ORIGENS, type Etapa, type MotivoAgoraNao, type Origem } from './lista-espera.js'
import { normalizarWhatsapp } from './validations.js'

export interface LeadDaLista {
  id: string
  nome: string
  whatsapp: string | null
  status: string | null
  created_at: string
}

/** Linha de public.crm_contatos. Só o operador lê. */
export interface FichaDoContato {
  lead_id: string
  instagram: string | null
  origem: Origem
  etapa: Etapa
  motivo_agora_nao: MotivoAgoraNao | null
  observacoes: string | null
  ultimo_contato_em: string | null
}

export interface Contato {
  leadId: string
  nome: string
  whatsapp: string
  instagram: string | null
  /** null: cadastro anterior à lista com origem. */
  origem: Origem | null
  etapa: Etapa
  motivo: MotivoAgoraNao | null
  observacoes: string
  ultimoContato: string | null
  entrouEm: string
  autorizouWhatsapp: boolean
  /** Pediu para sair da lista: não recebe mais mensagem. */
  saiuDaLista: boolean
  /** Já tem vaga no grupo. A etapa fica em "Assinou" sozinha. */
  temVaga: boolean
}

/**
 * Uma linha por WhatsApp. Quem entrou na lista e depois aderiu tem dois cadastros;
 * vale o que tem ficha, depois o mais recente.
 */
export function montarContatos(input: {
  leads: readonly LeadDaLista[]
  fichas: readonly FichaDoContato[]
  whatsappsComVaga: Iterable<string>
  leadsComAutorizacao: Iterable<string>
}): Contato[] {
  const fichas = new Map(input.fichas.map((ficha) => [ficha.lead_id, ficha]))
  const comVaga = new Set([...input.whatsappsComVaga].map(normalizarWhatsapp))
  const autorizados = new Set(input.leadsComAutorizacao)
  const grupos = new Map<string, LeadDaLista[]>()
  for (const lead of input.leads) {
    const chave = normalizarWhatsapp(lead.whatsapp ?? '') || lead.id
    grupos.set(chave, [...(grupos.get(chave) ?? []), lead])
  }

  return [...grupos].map(([chave, leads]) => {
    const ordenados = [...leads].sort(
      (a, b) => Number(fichas.has(b.id)) - Number(fichas.has(a.id)) || b.created_at.localeCompare(a.created_at),
    )
    const lead = ordenados[0]
    const ficha = fichas.get(lead.id)
    const temVaga = comVaga.has(chave)
    return {
      leadId: lead.id,
      nome: lead.nome,
      whatsapp: normalizarWhatsapp(lead.whatsapp ?? ''),
      instagram: ficha?.instagram ?? null,
      origem: ficha?.origem ?? null,
      etapa: temVaga ? 'assinou' as const : (ficha?.etapa ?? 'na_lista'),
      motivo: temVaga ? null : (ficha?.motivo_agora_nao ?? null),
      observacoes: ficha?.observacoes ?? '',
      ultimoContato: ficha?.ultimo_contato_em ?? null,
      entrouEm: leads.map((item) => item.created_at).sort()[0],
      autorizouWhatsapp: leads.some((item) => autorizados.has(item.id)),
      saiuDaLista: !temVaga && ficha?.motivo_agora_nao === 'saiu',
      temVaga,
    }
  }).sort((a, b) => b.entrouEm.localeCompare(a.entrouEm))
}

export interface FiltroDeContatos {
  etapa: Etapa | 'todas'
  origem: Origem | 'todas' | 'sem_origem'
  busca: string
}

export const FILTRO_VAZIO: FiltroDeContatos = { etapa: 'todas', origem: 'todas', busca: '' }

function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

/** Mesmo recorte na tela e na planilha. A busca olha nome, @ do Instagram e número. */
export function filtrarContatos(contatos: readonly Contato[], filtro: FiltroDeContatos): Contato[] {
  const termo = semAcento(filtro.busca.trim()).replace(/^@/, '')
  const digitos = filtro.busca.replace(/\D/g, '')
  return contatos.filter((contato) => {
    if (filtro.etapa !== 'todas' && contato.etapa !== filtro.etapa) return false
    if (filtro.origem === 'sem_origem' && contato.origem) return false
    if (filtro.origem !== 'todas' && filtro.origem !== 'sem_origem' && contato.origem !== filtro.origem) return false
    if (!termo) return true
    return semAcento(contato.nome).includes(termo)
      || (contato.instagram ?? '').includes(termo)
      || (digitos.length >= 4 && contato.whatsapp.includes(digitos))
  })
}

export function contarPorEtapa(contatos: readonly Contato[]): Record<Etapa, number> {
  const contagem = Object.fromEntries(Object.keys(ETAPAS).map((etapa) => [etapa, 0])) as Record<Etapa, number>
  for (const contato of contatos) contagem[contato.etapa] += 1
  return contagem
}

export function rotuloOrigem(origem: Origem | null): string {
  return origem ? ORIGENS[origem] : 'Sem origem'
}

export function rotuloEtapa(contato: Pick<Contato, 'etapa' | 'motivo'>): string {
  const etapa = ETAPAS[contato.etapa]
  return contato.etapa === 'agora_nao' && contato.motivo ? `${etapa}: ${MOTIVOS_AGORA_NAO[contato.motivo].toLowerCase()}` : etapa
}
