import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  filtrarContatos,
  montarContatos,
  rotuloOrigem,
  type FichaDoContato,
  type FiltroDeContatos,
  type LeadDaLista,
} from '../../src/lib/contatos.js'
import { hojeEmSaoPaulo } from '../../src/lib/datas.js'
import { lerTudo } from '../../src/lib/ler-tudo.js'
import { filtrarIntegrantes, rotuloSituacao, sorteadaDaLinha, type FiltroDaTela } from '../../src/lib/lista-operador.js'
import { MOTIVOS_AGORA_NAO, ETAPAS } from '../../src/lib/lista-espera.js'
import { situacoesPorMembro, type PagamentoDoCiclo } from '../../src/lib/mensalidades.js'
import { saldoDoCredito, type UsoParaSaldo } from '../../src/lib/saldo-credito.js'
import { centavosParaPlanilha, dataParaPlanilha, planilha } from '../_lib/csv.js'
import { mensagemDoBanco, validarPlanilha } from '../_lib/operador-validacao.js'
import { clienteServico, exigirOperador } from '../_lib/supabase-admin.js'

interface MembroBruto {
  id: string
  cota: number | null
  status: string
  data_contemplacao: string | null
  grupo_id: string
  leads: { nome: string; whatsapp: string | null; email: string | null } | { nome: string; whatsapp: string | null; email: string | null }[] | null
  planos: { nome: string } | { nome: string }[] | null
  grupos: { nome: string } | { nome: string }[] | null
}

interface CreditoBruto {
  id: string
  membro_id: string
  valor_centavos: number
  status: string
}

function um<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null
  return Array.isArray(valor) ? (valor[0] ?? null) : valor
}

function rotuloCredito(status: string): string {
  if (status === 'a_liberar') return 'A liberar'
  if (status === 'liberado') return 'Liberado'
  return status
}

async function planilhaDeContatos(admin: SupabaseClient, filtro: FiltroDeContatos): Promise<string> {
  const [leads, fichas, membros, autorizacoes] = await Promise.all([
    lerTudo<LeadDaLista>((de, ate) => admin.from('leads').select('id, nome, whatsapp, status, created_at').order('id').range(de, ate)),
    lerTudo<FichaDoContato>((de, ate) => admin.from('crm_contatos').select('lead_id, instagram, origem, etapa, motivo_agora_nao, observacoes, ultimo_contato_em').order('lead_id').range(de, ate)),
    lerTudo<{ leads: MembroBruto['leads'] }>((de, ate) => admin.from('membros').select('leads!membros_lead_id_fkey(whatsapp)').neq('status', 'cancelado').order('id').range(de, ate)),
    lerTudo<{ lead_id: string }>((de, ate) => admin.from('consentimentos').select('lead_id').eq('tipo', 'whatsapp_opt_in').eq('aceito', true).order('id').range(de, ate)),
  ])
  for (const busca of [leads, fichas, membros, autorizacoes]) {
    if (busca.error) throw new Error('Não foi possível ler a lista de espera.')
  }

  const contatos = montarContatos({
    leads: leads.data,
    fichas: fichas.data,
    whatsappsComVaga: membros.data.map((linha) => um(linha.leads)?.whatsapp ?? ''),
    leadsComAutorizacao: autorizacoes.data.map((linha) => linha.lead_id),
  })
  return planilha([
    ['Nome', 'WhatsApp', 'Instagram', 'Origem', 'Etapa', 'Motivo do agora não', 'Observações', 'Último contato', 'Autorizou WhatsApp', 'Entrou em'],
    ...filtrarContatos(contatos, filtro).map((contato) => [
      contato.nome,
      contato.whatsapp,
      contato.instagram ?? '',
      rotuloOrigem(contato.origem),
      ETAPAS[contato.etapa],
      contato.motivo ? MOTIVOS_AGORA_NAO[contato.motivo] : '',
      contato.observacoes,
      dataParaPlanilha(contato.ultimoContato),
      contato.saiuDaLista ? 'Pediu para sair' : contato.autorizouWhatsapp ? 'Sim' : 'Não',
      dataParaPlanilha(contato.entrouEm),
    ]),
  ])
}

async function planilhaDeIntegrantes(
  admin: SupabaseClient,
  grupoId: string,
  filtro: FiltroDaTela,
  busca: string,
): Promise<string> {
  const [membrosRes, creditosRes, usosRes, pagamentosRes, inicioRes] = await Promise.all([
    admin.from('membros').select('id, cota, status, data_contemplacao, grupo_id, leads!membros_lead_id_fkey(nome, whatsapp, email), planos!membros_plano_id_fkey(nome), grupos!membros_grupo_id_fkey(nome)').eq('grupo_id', grupoId).order('cota'),
    admin.from('creditos').select('id, membro_id, valor_centavos, status'),
    admin.from('usos_credito').select('credito_id, valor_centavos, status'),
    lerTudo<PagamentoDoCiclo & { membro_id: string }>((de, ate) => admin.from('pagamentos').select('membro_id, status, competencia, created_at').eq('grupo_id', grupoId).order('id').range(de, ate)),
    admin.from('calendario_sorteio').select('grupo_id, mes, data_prevista').eq('grupo_id', grupoId).eq('mes', 1),
  ])
  if (membrosRes.error) throw new Error(mensagemDoBanco(membrosRes.error.message))
  if (creditosRes.error) throw new Error(mensagemDoBanco(creditosRes.error.message))
  if (usosRes.error) throw new Error(mensagemDoBanco(usosRes.error.message))
  if (pagamentosRes.error) throw new Error(mensagemDoBanco(pagamentosRes.error.message))
  if (inicioRes.error) throw new Error(mensagemDoBanco(inicioRes.error.message))

  const usos = (usosRes.data ?? []) as UsoParaSaldo[]
  const creditos = (creditosRes.data ?? []) as CreditoBruto[]
  const membros = (membrosRes.data ?? []) as MembroBruto[]
  const situacoes = situacoesPorMembro({
    membros,
    pagamentos: pagamentosRes.data,
    calendarios: inicioRes.data ?? [],
    hoje: hojeEmSaoPaulo(),
  })
  const brutos = membros.map((membro) => ({
    ...membro,
    nome: um(membro.leads)?.nome ?? '',
    mensalidade: situacoes.get(membro.id) ?? 'aguardando_primeira' as const,
  }))
  const linhasFiltradas = filtrarIntegrantes(brutos, grupoId, filtro, busca)

  const linhas: string[][] = [[
    'Nome', 'WhatsApp', 'E-mail', 'Plano', 'Grupo', 'Número', 'Situação', 'Em dia', 'Crédito', 'Saldo', 'Situação do crédito', 'Bloqueado',
  ]]
  for (const membro of linhasFiltradas) {
    const sorteada = sorteadaDaLinha(membro.status, membro.data_contemplacao)
    const doMembro = creditos.filter((credito) => credito.membro_id === membro.id)
    const concedido = doMembro.reduce((soma, credito) => soma + credito.valor_centavos, 0)
    const saldo = doMembro.reduce((soma, credito) => soma + saldoDoCredito(credito.valor_centavos, usos, credito.id), 0)
    const lead = um(membro.leads)
    linhas.push([
      membro.nome,
      lead?.whatsapp ?? '',
      lead?.email ?? '',
      um(membro.planos)?.nome ?? '',
      um(membro.grupos)?.nome ?? '',
      membro.cota == null ? '' : String(membro.cota),
      rotuloSituacao(membro.status, membro.mensalidade, sorteada),
      membro.mensalidade === 'em_dia' ? 'Sim' : 'Não',
      doMembro.length === 0 ? '' : centavosParaPlanilha(concedido),
      doMembro.length === 0 ? '' : centavosParaPlanilha(saldo),
      doMembro.map((credito) => rotuloCredito(credito.status)).join(' | '),
      doMembro.length === 0 ? '' : (membro.mensalidade === 'em_dia' ? 'Não' : 'Sim'),
    ])
  }
  return planilha(linhas)
}

/** CSV da lista de espera ou das integrantes, com os filtros da tela. Só operador. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()

  try {
    await exigirOperador(req.headers.authorization)
    const entrada = validarPlanilha(req.body)
    if (!entrada.ok) return res.status(400).json({ erro: entrada.erro })

    const admin = clienteServico()
    const pedido = entrada.valor
    const arquivo = pedido.tipo === 'contatos'
      ? { nome: `lista-de-espera-${hojeEmSaoPaulo()}.csv`, corpo: await planilhaDeContatos(admin, pedido.filtro) }
      : { nome: `integrantes-${hojeEmSaoPaulo()}.csv`, corpo: await planilhaDeIntegrantes(admin, pedido.grupoId, pedido.filtro, pedido.busca) }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${arquivo.nome}"`)
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).send(arquivo.corpo)
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500
    return res.status(status).json({ erro: error instanceof Error ? error.message : 'Não consegui gerar a planilha.' })
  }
}
