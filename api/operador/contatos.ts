import type { VercelRequest, VercelResponse } from '@vercel/node'
import { mensagemDoBanco, validarFicha } from '../_lib/operador-validacao.js'
import { clienteServico, exigirOperador } from '../_lib/supabase-admin.js'

/** Ficha da lista de espera: etapa, motivo, observação e último contato. Só operador, com histórico na auditoria. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()

  try {
    const operador = await exigirOperador(req.headers.authorization)
    const entrada = validarFicha(req.body)
    if (!entrada.ok) return res.status(400).json({ erro: entrada.erro })
    const ficha = entrada.valor
    const feito = await clienteServico().rpc('atualizar_contato', {
      p_lead_id: ficha.leadId,
      p_etapa: ficha.etapa,
      p_motivo: ficha.motivo,
      p_observacoes: ficha.observacoes,
      p_ultimo_contato: ficha.ultimoContato,
      p_instagram: ficha.instagram,
      p_origem: ficha.origem,
      p_ator: operador.id,
    })
    if (feito.error) return res.status(409).json({ erro: mensagemDoBanco(feito.error.message) })
    return res.status(200).json(feito.data)
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500
    return res.status(status).json({ erro: error instanceof Error ? error.message : 'Falha ao salvar o contato.' })
  }
}
