import { useCallback, useEffect, useMemo, useState } from 'react'
import { montarContatos, type FichaDoContato, type FiltroDeContatos, type LeadDaLista } from '@/lib/contatos'
import { hojeEmSaoPaulo } from '@/lib/datas'
import { lerTudo } from '@/lib/ler-tudo'
import type { FiltroDaTela } from '@/lib/lista-operador'
import { situacoesPorMembro, type SituacaoDaMensalidade } from '@/lib/mensalidades'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/use-auth'

export function um<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null
  return Array.isArray(valor) ? (valor[0] ?? null) : valor
}

interface MembroLinha {
  id: string
  cota: number | null
  status: string
  data_contemplacao: string | null
  grupo_id: string
  created_at: string
  leads: { nome: string; whatsapp: string; email: string | null } | { nome: string; whatsapp: string; email: string | null }[] | null
  planos: { nome: string; preco: number; credito_sorteio: number; slug: string | null } | { nome: string; preco: number; credito_sorteio: number; slug: string | null }[] | null
}

/** A situação sai dos pagamentos, na hora. A coluna em_dia do banco só muda quando algo é registrado. */
export interface Membro extends MembroLinha {
  mensalidade: SituacaoDaMensalidade
}

export interface GrupoLinha {
  id: string
  nome: string
  total_vagas: number | null
  vagas_preenchidas: number | null
  status: string | null
  cobranca_iniciada_em: string | null
  ultimo_mes_sorteado: number | null
}

export interface CalendarioLinha {
  grupo_id: string
  mes: number
  quantidade: number
  data_prevista: string | null
  conferido_em: string | null
}

export interface SorteioLinha {
  id: string
  grupo_id: string
  mes: number
  data_sorteio: string
  sorteados: unknown
  elegiveis: unknown
}

export interface PagamentoLinha {
  id: string
  membro_id: string
  grupo_id: string | null
  competencia: string | null
  valor_centavos: number | null
  status: string
  origem: string | null
  forma_manual: string | null
  observacao: string | null
  created_at: string
}

export interface CreditoLinha {
  id: string
  membro_id: string
  valor_centavos: number
  mes: number
  status: string
}

export interface UsoCreditoLinha {
  id: string
  credito_id: string
  membro_id: string
  procedimento_id: string
  procedimento_nome: string
  valor_centavos: number
  data_uso: string
  observacao: string | null
  usado_por: string | null
  status: string
  created_at: string
}

export type PlanilhaPedida =
  | ({ tipo: 'contatos' } & FiltroDeContatos)
  | { tipo: 'integrantes'; grupoId: string; filtro: FiltroDaTela; busca: string }

const SEM_CONEXAO = 'Não consegui falar com o servidor. Confira a internet e tente de novo.'

export function useOperador() {
  const { session } = useAuth()
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [linhasDeMembros, setLinhasDeMembros] = useState<MembroLinha[]>([])
  const [leads, setLeads] = useState<LeadDaLista[]>([])
  const [fichas, setFichas] = useState<FichaDoContato[]>([])
  const [autorizados, setAutorizados] = useState<string[]>([])
  const [grupos, setGrupos] = useState<GrupoLinha[]>([])
  const [calendarios, setCalendarios] = useState<CalendarioLinha[]>([])
  const [sorteios, setSorteios] = useState<SorteioLinha[]>([])
  const [pagamentos, setPagamentos] = useState<PagamentoLinha[]>([])
  const [creditos, setCreditos] = useState<CreditoLinha[]>([])
  const [usos, setUsos] = useState<UsoCreditoLinha[]>([])

  const carregar = useCallback(async () => {
    const [m, l, f, a, g, c, s, p, cr, u] = await Promise.all([
      lerTudo<MembroLinha>((de, ate) => supabase.from('membros').select('id, cota, status, data_contemplacao, grupo_id, created_at, leads!membros_lead_id_fkey(nome, whatsapp, email), planos!membros_plano_id_fkey(nome, preco, credito_sorteio, slug)').order('cota').order('id').range(de, ate)),
      lerTudo<LeadDaLista>((de, ate) => supabase.from('leads').select('id, nome, whatsapp, status, created_at').order('id').range(de, ate)),
      lerTudo<FichaDoContato>((de, ate) => supabase.from('crm_contatos').select('lead_id, instagram, origem, etapa, motivo_agora_nao, observacoes, ultimo_contato_em').order('lead_id').range(de, ate)),
      lerTudo<{ lead_id: string }>((de, ate) => supabase.from('consentimentos').select('lead_id').eq('tipo', 'whatsapp_opt_in').eq('aceito', true).order('id').range(de, ate)),
      supabase.from('grupos').select('id, nome, total_vagas, vagas_preenchidas, status, cobranca_iniciada_em, ultimo_mes_sorteado').order('created_at', { ascending: false }),
      supabase.from('calendario_sorteio').select('grupo_id, mes, quantidade, data_prevista, conferido_em').order('mes'),
      supabase.from('sorteios').select('id, grupo_id, mes, data_sorteio, sorteados, elegiveis').order('mes'),
      lerTudo<PagamentoLinha>((de, ate) => supabase.from('pagamentos').select('id, membro_id, grupo_id, competencia, valor_centavos, status, origem, forma_manual, observacao, created_at').order('created_at', { ascending: false }).order('id').range(de, ate)),
      supabase.from('creditos').select('id, membro_id, valor_centavos, mes, status'),
      supabase.from('usos_credito').select('id, credito_id, membro_id, procedimento_id, procedimento_nome, valor_centavos, data_uso, observacao, usado_por, status, created_at').order('created_at', { ascending: false }),
    ])
    const falha = [m, l, f, a, g, c, s, p, cr, u].some((resposta) => resposta.error)
    setErro(falha ? 'Não consegui carregar tudo. Atualize a página antes de registrar qualquer coisa.' : null)
    setLinhasDeMembros(m.data)
    setLeads(l.data)
    setFichas(f.data)
    setAutorizados(a.data.map((linha) => linha.lead_id))
    setGrupos((g.data as GrupoLinha[] | null) ?? [])
    setCalendarios((c.data as CalendarioLinha[] | null) ?? [])
    setSorteios((s.data as SorteioLinha[] | null) ?? [])
    setPagamentos(p.data)
    setCreditos((cr.data as CreditoLinha[] | null) ?? [])
    setUsos((u.data as UsoCreditoLinha[] | null) ?? [])
    setCarregando(false)
  }, [])

  const membros = useMemo<Membro[]>(() => {
    const situacoes = situacoesPorMembro({ membros: linhasDeMembros, pagamentos, calendarios, hoje: hojeEmSaoPaulo() })
    return linhasDeMembros.map((membro) => ({ ...membro, mensalidade: situacoes.get(membro.id) ?? 'aguardando_primeira' }))
  }, [linhasDeMembros, pagamentos, calendarios])

  const contatos = useMemo(() => montarContatos({
    leads,
    fichas,
    whatsappsComVaga: linhasDeMembros.filter((membro) => membro.status !== 'cancelado').map((membro) => um(membro.leads)?.whatsapp ?? ''),
    leadsComAutorizacao: autorizados,
  }), [leads, fichas, linhasDeMembros, autorizados])

  useEffect(() => { void carregar() }, [carregar])

  const postar = useCallback((rota: string, corpo: unknown) => fetch(rota, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
    body: JSON.stringify(corpo),
  }).catch(() => null), [session?.access_token])

  /** POST autenticado nas rotas do operador. Devolve a mensagem de erro em português ou null. */
  const chamar = useCallback(async (rota: string, corpo: unknown): Promise<{ erro: string | null; dados: Record<string, unknown> }> => {
    const resposta = await postar(rota, corpo)
    if (!resposta) return { erro: SEM_CONEXAO, dados: {} }
    const dados = (await resposta.json().catch(() => ({}))) as Record<string, unknown>
    if (!resposta.ok) return { erro: typeof dados.erro === 'string' ? dados.erro : 'Não deu certo. Tente de novo.', dados }
    await carregar()
    return { erro: null, dados }
  }, [postar, carregar])

  const baixarCsv = useCallback(async (corpo: PlanilhaPedida): Promise<{ erro: string | null }> => {
    const resposta = await postar('/api/operador/exportar', corpo)
    if (!resposta) return { erro: SEM_CONEXAO }
    if (!resposta.ok) {
      const dados = (await resposta.json().catch(() => ({}))) as { erro?: string }
      return { erro: dados.erro ?? 'Não consegui gerar a planilha.' }
    }
    const nome = /filename="([^"]+)"/.exec(resposta.headers.get('Content-Disposition') ?? '')?.[1] ?? 'planilha.csv'
    const blob = await resposta.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = nome
    link.click()
    URL.revokeObjectURL(url)
    return { erro: null }
  }, [postar])

  return { carregando, erro, membros, contatos, grupos, calendarios, sorteios, pagamentos, creditos, usos, chamar, baixarCsv }
}

export type Operador = ReturnType<typeof useOperador>
