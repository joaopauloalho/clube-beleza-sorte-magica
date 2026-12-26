import type { VercelRequest, VercelResponse } from '@vercel/node'
import { ULTIMO_MES_COM_SORTEIO } from '../../src/lib/calendarioDoGrupo.js'
import { filtrarElegiveis, quantidadeDoMes, sortear } from '../../src/lib/sorteio.js'
import { acasoSeguro } from '../_lib/acaso.js'
import { lerEstadoDoCalendario } from '../_lib/calendario-servidor.js'
import { dataIso, ehUuid, mensagemDoBanco } from '../_lib/operador-validacao.js'
import { clienteServico, exigirOperador } from '../_lib/supabase-admin.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()

  try {
    const operador = await exigirOperador(req.headers.authorization)
    const grupoId = req.body?.grupoId
    const data = dataIso(req.body?.data)
    if (!ehUuid(grupoId)) return res.status(400).json({ erro: 'Grupo inválido.' })
    if (!data) return res.status(400).json({ erro: 'Informe a data do sorteio.' })

    const admin = clienteServico()
    const estado = await lerEstadoDoCalendario(admin, grupoId)
    if (!estado.calendario) return res.status(409).json({ erro: mensagemDoBanco('calendario_nao_definido') })
    const mes = estado.mesesJaSorteados + 1
    const prevista = estado.calendario[mes - 1] ?? 0
    if (mes > ULTIMO_MES_COM_SORTEIO) return res.status(409).json({ erro: mensagemDoBanco('ciclo_encerrado') })
    if (prevista <= 0 && mes < ULTIMO_MES_COM_SORTEIO) return res.status(409).json({ erro: mensagemDoBanco('mes_sem_sorteio') })

    const membrosBusca = await admin
      .from('membros')
      .select('id, cota, em_dia, status, data_contemplacao')
      .eq('grupo_id', grupoId)
    if (membrosBusca.error) return res.status(500).json({ erro: 'Não foi possível ler os membros.' })

    const elegiveis = filtrarElegiveis(
      (membrosBusca.data ?? []).map((membro) => ({
        id: membro.id,
        cota: membro.cota ?? 0,
        emDia: Boolean(membro.em_dia),
        jaSorteado: Boolean(membro.data_contemplacao) || membro.status === 'sorteado',
        status: membro.status ?? '',
      })),
    )
    const escolhidos = sortear(elegiveis, quantidadeDoMes(mes, prevista, elegiveis.length), acasoSeguro)
    if (escolhidos.length === 0) return res.status(409).json({ erro: mensagemDoBanco('sem_elegiveis') })

    const aplicado = await admin.rpc('aplicar_sorteio', {
      p_grupo_id: grupoId,
      p_data: data,
      p_sorteados: escolhidos.map((item) => item.membroId),
      p_ator: operador.id,
    })
    if (aplicado.error) {
      return res.status(409).json({ erro: mensagemDoBanco(aplicado.error.message) })
    }

    return res.status(200).json({
      ok: true,
      elegiveis,
      sorteados: escolhidos,
      resultado: aplicado.data,
    })
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500
    const mensagem = error instanceof Error ? error.message : 'Falha no sorteio.'
    return res.status(status).json({ erro: mensagem })
  }
}
