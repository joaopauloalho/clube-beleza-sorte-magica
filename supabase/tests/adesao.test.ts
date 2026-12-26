import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { PGlite } from '@electric-sql/pglite'
import { calendarioPadrao } from '../../src/lib/calendarioDoGrupo'
import { getPlanBySlug } from '../../src/lib/plans'
import { TEXTO_REGULAMENTO, textoDoPlanoEscolhido, VERSAO_REGULAMENTO } from '../../src/lib/regulamento'
import {
  chamar, como, cpfDeTeste, criarBanco, criarConta, criarOperador, erroDe, foneDeTeste, linhas, reservar, reservarComo, valor,
} from './banco'

let db: PGlite
let operador: string
const servico = <T>(acao: () => Promise<T>) => como(db, 'service_role', null, acao)
const aberta = () => como(db, 'anon', null, () => chamar<boolean>(db, 'adesao_aberta'))

before(async () => {
  db = await criarBanco()
  operador = await criarOperador(db)
})
after(() => db.close())

test('sem grupo aberto ninguém reserva, e abrir o grupo é um ato do operador', async () => {
  assert.equal(await aberta(), false)
  const { resposta } = await reservar(db, 900, 'suprema')
  assert.deepEqual(resposta, { ok: false, erro: 'vagas_fechadas' })
  assert.equal(await valor(db, `select count(*)::int from public.leads where status = 'adesao'`), 0)

  const criado = await servico(() => chamar(db, 'criar_grupo', { p_nome: 'Turma de fevereiro', p_ator: operador }))
  assert.equal(criado.ok, true)
  assert.equal(await aberta(), true)
  const [grupo] = await linhas(db, 'select plano_id, total_vagas, status from public.grupos where id = $1', [criado.grupo_id])
  assert.deepEqual(grupo, { plano_id: null, total_vagas: 50, status: 'aberto' })
  assert.equal(
    await erroDe(() => servico(() => chamar(db, 'criar_grupo', { p_nome: 'Segundo grupo', p_ator: operador }))),
    'grupo_ja_aberto',
  )
})

test('Radiante e Suprema entram no mesmo grupo, com o aceite do plano escolhido', async () => {
  const radiante = await reservar(db, 1, 'radiante')
  const suprema = await reservar(db, 2, 'suprema')
  assert.equal(radiante.resposta.status, 'reservado')
  assert.equal(suprema.resposta.grupo_id, radiante.resposta.grupo_id)
  assert.deepEqual([radiante.resposta.cota, suprema.resposta.cota], [1, 2])

  for (const [{ uid }, slug] of [[radiante, 'radiante'], [suprema, 'suprema']] as const) {
    const plano = getPlanBySlug(slug)
    const [aceite] = await linhas(db, `select c.texto_aceito, c.versao from public.consentimentos c
      join public.membros m on m.id = c.membro_id where m.user_id = $1 and c.tipo = 'regulamento'`, [uid])
    const naTela = `${TEXTO_REGULAMENTO} ${textoDoPlanoEscolhido({
      nome: plano.nome, mensalidade: plano.mensalidade, credito: plano.credito, desconto: plano.precoMembro,
    })}`
    assert.equal(aceite.texto_aceito, naTela.replace(/\u00a0/g, ' '))
    assert.equal(aceite.versao, VERSAO_REGULAMENTO)
  }
})

test('repetir a reserva devolve a mesma cota', async () => {
  const uid = await valor<string>(db, `select user_id from public.membros where cota = 1`)
  const denovo = await como(db, 'authenticated', uid, () => reservarComo(db, 1, 'suprema'))
  assert.equal(denovo.status, 'ja_reservado')
  assert.equal(denovo.cota, 1)
})

test('página antiga, regulamento sem aceite e dados inválidos não reservam', async () => {
  const uid = await criarConta(db, 'tentativas@exemplo.test')
  const tentar = (extra: Record<string, unknown>, plano = 'suprema') =>
    como(db, 'authenticated', uid, () => reservarComo(db, 3, plano, extra)).then((r) => r.erro)
  assert.equal(await tentar({ p_versao_regulamento: null }), 'pagina_desatualizada')
  assert.equal(await tentar({ p_versao_regulamento: '2026-01-01' }), 'pagina_desatualizada')
  assert.equal(await tentar({ p_aceitou_regulamento: false }), 'regulamento')
  assert.equal(await tentar({ p_nome: 'Jo' }), 'nome')
  assert.equal(await tentar({ p_cpf: '11111111111' }), 'cpf')
  assert.equal(await tentar({ p_whatsapp: '4333330000' }), 'whatsapp')
  assert.equal(await tentar({}, 'essencial'), 'plano_inexistente')
  assert.equal(await tentar({ p_whatsapp: foneDeTeste(1) }), 'cadastro_existente')
  assert.equal(await tentar({ p_cpf: cpfDeTeste(2) }), 'cadastro_existente')
  // Sem um plano à venda, a resposta não conta se o CPF ou o WhatsApp são de uma integrante.
  assert.equal(await tentar({ p_cpf: cpfDeTeste(2), p_whatsapp: foneDeTeste(1) }, 'essencial'), 'plano_inexistente')
  assert.equal(await valor(db, `select count(*)::int from public.membros where user_id = $1`, [uid]), 0)
})

test('quem não entrou na conta não reserva', async () => {
  const semPermissao = await erroDe(() => como(db, 'anon', null, () => reservarComo(db, 3, 'suprema')))
  assert.match(semPermissao, /permission denied/)
})

test('quem está na lista de espera consegue aderir com o mesmo WhatsApp', async () => {
  await como(db, 'anon', null, () => chamar(db, 'registrar_lista_espera', {
    p_nome: 'Pessoa da Lista', p_whatsapp: foneDeTeste(4), p_opt_in_whatsapp: true, p_origem: 'sorteio-instagram',
  }))
  const { resposta } = await reservar(db, 4, 'radiante')
  assert.equal(resposta.status, 'reservado')
  const cadastros = await linhas(db, 'select nome, status, dedupe_whatsapp from public.leads where whatsapp_normalizado = $1 order by created_at', [foneDeTeste(4)])
  assert.deepEqual(cadastros, [
    { nome: 'Pessoa da Lista', status: 'lista_espera', dedupe_whatsapp: true },
    { nome: 'Pessoa Teste 4', status: 'adesao', dedupe_whatsapp: false },
  ])
})

test('cadastro antigo com o mesmo CPF, e-mail e WhatsApp não trava nem é alterado', async () => {
  const antigo = (await linhas(db, `select * from public.leads where email = 'antiga1@exemplo.test'`))[0]
  const uid = await criarConta(db, 'Antiga1@exemplo.test')
  const resposta = await como(db, 'authenticated', uid, () =>
    reservarComo(db, 5, 'suprema', { p_cpf: antigo.cpf, p_whatsapp: antigo.whatsapp }))
  assert.equal(resposta.status, 'reservado')
  assert.deepEqual((await linhas(db, 'select * from public.leads where id = $1', [antigo.id]))[0], antigo)
  assert.equal(await valor(db, 'select email from public.leads where user_id = $1', [uid]), null)
})

test('cancelar antes do início libera a vaga e a cota, e quem cancelou fala com a clínica', async () => {
  const [membro] = await linhas(db, 'select id, user_id, cota from public.membros where cota = 2')
  const cancelar = (motivo: string) => servico(() => chamar(db, 'cancelar_reserva', { p_membro_id: membro.id, p_motivo: motivo, p_ator: operador }))
  assert.equal(await erroDe(() => cancelar('oi')), 'motivo_obrigatorio')
  const antes = await valor<number>(db, `select vagas_preenchidas from public.grupos where status = 'aberto'`)
  assert.equal((await cancelar('Desistiu por mensagem')).vagas_preenchidas, antes - 1)

  const denovo = await como(db, 'authenticated', membro.user_id, () => reservarComo(db, 2, 'suprema'))
  assert.deepEqual(denovo, { ok: false, erro: 'reserva_cancelada' })
  const nova = await reservar(db, 6, 'radiante')
  assert.equal(nova.resposta.cota, 2)
})

test('o grupo não começa com menos de 12, nem com data passada, nem com conta errada', async () => {
  const grupo = await valor<string>(db, `select id from public.grupos where status = 'aberto'`)
  const amanha = await valor<string>(db, `select (public.hoje_do_clube() + 1)::text`)
  const ontem = await valor<string>(db, `select (public.hoje_do_clube() - 1)::text`)
  const iniciar = (calendario: number[], data: string) =>
    servico(() => chamar(db, 'iniciar_grupo', { p_grupo_id: grupo, p_calendario: calendario, p_primeiro_sorteio: data, p_ator: operador }))
  assert.equal(await erroDe(() => iniciar(calendarioPadrao(12), amanha)), 'grupo_pequeno')
  for (let n = 10; n < 20; n += 1) await reservar(db, n, n % 2 ? 'radiante' : 'suprema')
  const total = await valor<number>(db, `select count(*)::int from public.membros where grupo_id = $1 and status <> 'cancelado'`, [grupo])
  assert.ok(total >= 12)
  assert.equal(await erroDe(() => iniciar(calendarioPadrao(total), ontem)), 'data_do_sorteio_invalida')
  assert.equal(await erroDe(() => iniciar(calendarioPadrao(total + 1), amanha)), 'conta_nao_fecha')
  assert.equal(await valor(db, 'select cobranca_iniciada_em from public.grupos where id = $1', [grupo]), null)

  const pagar = () => servico(() => chamar(db, 'registrar_pagamento_manual', {
    p_membro_id: membroDoGrupo, p_competencia: amanha, p_valor_centavos: 9900, p_forma: 'dinheiro', p_observacao: null, p_ator: operador,
  }))
  const membroDoGrupo = await valor<string>(db, `select id from public.membros where grupo_id = $1 and cota = 1`, [grupo])
  assert.equal(await erroDe(pagar), 'cobranca_nao_iniciada')

  const feito = await iniciar(calendarioPadrao(total), amanha)
  assert.equal(feito.integrantes, total)
  const [depois] = await linhas(db, 'select status, total_vagas, vagas_preenchidas from public.grupos where id = $1', [grupo])
  assert.deepEqual(depois, { status: 'completo', total_vagas: total, vagas_preenchidas: total })
  assert.equal(await valor(db, `select count(*)::int from public.membros where grupo_id = $1 and status = 'ativo'`, [grupo]), total)
  assert.equal(await erroDe(() => iniciar(calendarioPadrao(total), amanha)), 'grupo_ja_iniciado')
  assert.equal(
    await erroDe(() => servico(() => chamar(db, 'cancelar_reserva', { p_membro_id: membroDoGrupo, p_motivo: 'Depois do início', p_ator: operador }))),
    'grupo_ja_iniciado',
  )
  assert.equal(await aberta(), false)
})

test('a vaga 50 fecha o grupo e a 51ª pessoa não entra', async () => {
  const { grupo_id } = await servico(() => chamar(db, 'criar_grupo', { p_nome: 'Grupo cheio', p_ator: operador }))
  for (let n = 100; n < 150; n += 1) {
    const { resposta } = await reservar(db, n, n < 113 ? 'radiante' : 'suprema')
    assert.equal(resposta.cota, n - 99)
  }
  const [grupo] = await linhas(db, 'select status, vagas_preenchidas from public.grupos where id = $1', [grupo_id])
  assert.deepEqual(grupo, { status: 'completo', vagas_preenchidas: 50 })
  assert.equal(await aberta(), false)
  assert.equal((await reservar(db, 150, 'suprema')).resposta.erro, 'vagas_fechadas')
  assert.equal((await reservar(db, 152, 'suprema', { p_cpf: cpfDeTeste(101) })).resposta.erro, 'vagas_fechadas')

  const ultima = await valor<string>(db, 'select id from public.membros where grupo_id = $1 and cota = 50', [grupo_id])
  await servico(() => chamar(db, 'cancelar_reserva', { p_membro_id: ultima, p_motivo: 'Desistiu antes do início', p_ator: operador }))
  assert.equal(await aberta(), true)
  assert.equal((await reservar(db, 151, 'radiante')).resposta.cota, 50)
})

test('só a própria integrante e o operador leem o plano que saiu da venda', async () => {
  const uid = await criarConta(db, 'plano.antigo@exemplo.test')
  await db.query(`insert into public.membros (plano_id, user_id, status) select id, $1, 'ativo' from public.planos where slug = 'essencial'`, [uid])
  const ler = (papel: 'anon' | 'authenticated', conta: string | null) =>
    como(db, papel, conta, () => valor<number>(db, `select count(*)::int from public.planos where slug = 'essencial'`))
  assert.equal(await ler('anon', null), 0)
  assert.equal(await ler('authenticated', uid), 1)
  assert.equal(await ler('authenticated', operador), 1)
  assert.equal(await ler('authenticated', await criarConta(db, 'outra@exemplo.test')), 0)
})
