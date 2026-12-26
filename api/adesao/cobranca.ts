import type { VercelRequest, VercelResponse } from '@vercel/node'
import { criarClienteAbacate, ForaDoModoTesteError } from '../_lib/abacatepay.js'
import { decidirCobranca, idDoProduto, pixAutomaticoLigado } from '../_lib/cobranca.js'
import { clienteServico, usuarioDoBearer } from '../_lib/supabase-admin.js'
import { getPlanBySlug, precoEmCentavos } from '../../src/lib/plans.js'
import { apenasDigitos, normalizarWhatsapp } from '../../src/lib/validations.js'

/**
 * Pix Automático da própria integrante, depois que o grupo começa.
 * GET diz se já dá para autorizar. POST cria o checkout dela, ou devolve o que já existe.
 * Um pedido nunca cria cobrança para outra pessoa, e o produto é sempre o do plano dela.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).end()

  try {
    const usuario = await usuarioDoBearer(req.headers.authorization)
    const admin = clienteServico()
    const membroBusca = await admin
      .from('membros')
      .select('id, grupo_id, plano_id, status, leads!membros_lead_id_fkey(nome, email, cpf, whatsapp)')
      .eq('user_id', usuario.id)
      .maybeSingle()
    const membro = membroBusca.data
    if (!membro || membro.status === 'cancelado') return res.status(404).json({ erro: 'Nenhuma vaga ativa para esta conta.' })

    const grupoBusca = await admin.from('grupos').select('id, cobranca_iniciada_em').eq('id', membro.grupo_id).single()
    const grupo = grupoBusca.data
    if (!grupo) return res.status(404).json({ erro: 'Grupo não encontrado.' })

    const decisao = decidirCobranca({
      grupoIniciado: Boolean(grupo.cobranca_iniciada_em),
      pixAutomaticoLigado: pixAutomaticoLigado(),
    })
    if (req.method === 'GET' || !decisao.cobrar) {
      return res.status(200).json({ liberada: decisao.cobrar, motivo: decisao.motivo, aviso: decisao.aviso })
    }

    const existente = await admin.from('assinaturas').select('checkout_url').eq('membro_id', membro.id).maybeSingle()
    if (existente.data?.checkout_url) {
      return res.status(200).json({ liberada: true, motivo: 'liberado', aviso: null, checkoutUrl: existente.data.checkout_url })
    }

    const appUrl = process.env.APP_URL?.replace(/\/$/, '')
    if (!appUrl) return res.status(500).json({ erro: 'APP_URL ausente.' })

    const planoBusca = await admin.from('planos').select('id, slug, preco, abacate_product_id').eq('id', membro.plano_id).single()
    const plano = planoBusca.data
    const canonico = getPlanBySlug(plano?.slug)
    if (!plano || !canonico || Number(plano.preco) !== canonico.mensalidade) {
      return res.status(409).json({ erro: 'O plano no banco não está alinhado à fonte única. Cobrança não criada.' })
    }

    const lead = Array.isArray(membro.leads) ? membro.leads[0] : membro.leads
    const email = lead?.email ?? usuario.email
    if (!lead?.nome || !lead.cpf || !email) return res.status(409).json({ erro: 'Faltam dados do cadastro. Fale com a clínica.' })

    const abacate = criarClienteAbacate()
    let produtoId = plano.abacate_product_id as string | null
    if (!produtoId) {
      produtoId = await abacate.criarProduto({
        externalId: idDoProduto(canonico.slug, canonico.mensalidade),
        nome: `${canonico.nome} mensal`,
        precoCentavos: precoEmCentavos(canonico.mensalidade),
      })
      await admin.from('planos').update({ abacate_product_id: produtoId }).eq('id', plano.id)
    }

    const clienteId = await abacate.criarCliente({
      nome: lead.nome,
      email,
      cpf: apenasDigitos(lead.cpf),
      celular: normalizarWhatsapp(lead.whatsapp ?? ''),
    })
    const checkout = await abacate.criarAssinaturaPix({
      productId: produtoId,
      externalId: membro.id,
      customerId: clienteId,
      completionUrl: `${appUrl}/area`,
      returnUrl: `${appUrl}/area`,
    })

    await admin.from('assinaturas').upsert({
      membro_id: membro.id,
      plano_id: plano.id,
      grupo_id: grupo.id,
      external_id: membro.id,
      customer_id: clienteId,
      checkout_id: checkout.id,
      checkout_url: checkout.url,
      status: 'checkout_criado',
      dev_mode: true,
      metodo: 'PIX',
      updated_at: new Date().toISOString(),
    }, { onConflict: 'membro_id' })

    return res.status(200).json({ liberada: true, motivo: 'liberado', aviso: null, checkoutUrl: checkout.url })
  } catch (error) {
    const status = error instanceof ForaDoModoTesteError ? 409 : (error as { status?: number }).status ?? 500
    const mensagem = error instanceof Error ? error.message : 'Falha ao preparar a cobrança.'
    return res.status(status).json({ erro: mensagem })
  }
}
