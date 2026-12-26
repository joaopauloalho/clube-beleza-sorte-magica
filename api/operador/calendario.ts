import type { VercelRequest, VercelResponse } from '@vercel/node'
import { editarMes, refazerRestante } from '../../src/lib/calendarioDoGrupo.js'
import { lerEstadoDoCalendario } from '../_lib/calendario-servidor.js'
import { mensagemDoBanco, validarAcaoDoCalendario } from '../_lib/operador-validacao.js'
import { clienteServico, exigirOperador } from '../_lib/supabase-admin.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()

  try {
    const operador = await exigirOperador(req.headers.authorization)
    const entrada = validarAcaoDoCalendario(req.body)
    if (!entrada.ok) return res.status(400).json({ erro: entrada.erro })
    const pedido = entrada.valor
    const admin = clienteServico()

    if (pedido.acao === 'conferir') {
      const feito = await admin.rpc('confirmar_conferencia', { p_grupo_id: pedido.grupoId, p_ator: operador.id })
      if (feito.error) return res.status(409).json({ erro: mensagemDoBanco(feito.error.message) })
      return res.status(200).json(feito.data)
    }

    // O calendário nasce em "Iniciar grupo" (api/operador/grupos). Aqui só muda o que ainda não foi sorteado.
    const estado = await lerEstadoDoCalendario(admin, pedido.grupoId)
    if (!estado.calendario) return res.status(409).json({ erro: mensagemDoBanco('calendario_nao_definido') })

    let novo: number[]
    try {
      novo = pedido.acao === 'editar'
        ? editarMes(estado.calendario, {
            mes: pedido.mes,
            quantidade: pedido.quantidade,
            tamanho: estado.tamanho,
            mesesJaSorteados: estado.mesesJaSorteados,
          })
        : refazerRestante(estado.calendario, estado.mesesJaSorteados, estado.pool)
    } catch (erro) {
      return res.status(422).json({ erro: erro instanceof Error ? erro.message : 'Calendário inválido.' })
    }

    const salvo = await admin.rpc('salvar_calendario_sorteio', {
      p_grupo_id: pedido.grupoId,
      p_calendario: novo,
      p_primeiro_sorteio: null,
      p_motivo: pedido.motivo,
      p_ator: operador.id,
    })
    if (salvo.error) return res.status(409).json({ erro: mensagemDoBanco(salvo.error.message) })
    return res.status(200).json({ ok: true, calendario: novo })
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500
    return res.status(status).json({ erro: error instanceof Error ? error.message : 'Falha no calendário.' })
  }
}
