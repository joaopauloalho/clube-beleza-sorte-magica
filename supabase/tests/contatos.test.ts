import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { PGlite } from '@electric-sql/pglite'
import { TEXTO_OPTIN_LISTA, TEXTO_OPTIN_WHATSAPP } from '../../src/lib/copy'
import { ETAPAS, MOTIVOS_AGORA_NAO, normalizarInstagram, ORIGENS } from '../../src/lib/lista-espera'
import { chamar, como, criarBanco, criarConta, criarOperador, erroDe, foneDeTeste, linhas, valor } from './banco'

let db: PGlite
let operador: string
let visitante: string

before(async () => {
  db = await criarBanco()
  operador = await criarOperador(db)
  visitante = await criarConta(db, 'conta.comum@exemplo.test')
})
after(() => db.close())

const entrar = (extra: Record<string, unknown>) =>
  como(db, 'anon', null, () => chamar(db, 'registrar_lista_espera', { p_nome: 'Pessoa Interessada', p_opt_in_whatsapp: true, p_origem: 'site', ...extra }))

const cadastro = async (whatsapp: string) => (await linhas(db, `
  select l.id, l.nome, l.status, c.instagram, c.origem, c.etapa from public.leads l
  left join public.crm_contatos c on c.lead_id = l.id where l.whatsapp_normalizado = $1`, [whatsapp]))[0]

test('a lista guarda nome, WhatsApp, @ e origem, com a autorização que a tela mostrou', async () => {
  const resposta = await entrar({ p_whatsapp: '+55 (43) 98000-0001', p_instagram: '@Pessoa.Teste', p_origem: 'sorteio-instagram' })
  assert.deepEqual(resposta, { ok: true, status: 'recebido' })
  const { id, ...lido } = await cadastro('43980000001')
  assert.deepEqual(lido, { nome: 'Pessoa Interessada', status: 'lista_espera', instagram: 'pessoa.teste', origem: 'sorteio-instagram', etapa: 'na_lista' })
  assert.deepEqual(await linhas(db, 'select tipo, texto_aceito, origem from public.consentimentos where lead_id = $1', [id]), [
    { tipo: 'whatsapp_opt_in', texto_aceito: TEXTO_OPTIN_LISTA, origem: 'lista_espera' },
  ])
})

test('repetir o número não muda o cadastro nem conta que ele já existia', async () => {
  const antes = await linhas(db, 'select * from public.leads l join public.crm_contatos c on c.lead_id = l.id order by l.id')
  const consentimentos = await valor(db, 'select count(*)::int from public.consentimentos')
  const resposta = await entrar({ p_nome: 'Outro Nome', p_whatsapp: '43980000001', p_instagram: '@invasor', p_origem: 'parceiro' })
  assert.deepEqual(resposta, { ok: true, status: 'recebido' })
  assert.deepEqual(await linhas(db, 'select * from public.leads l join public.crm_contatos c on c.lead_id = l.id order by l.id'), antes)
  assert.equal(await valor(db, 'select count(*)::int from public.consentimentos'), consentimentos)
})

test('dado inválido volta com o campo, e origem desconhecida vira "site"', async () => {
  assert.equal((await entrar({ p_nome: 'Jo', p_whatsapp: foneDeTeste(1) })).erro, 'nome')
  assert.equal((await entrar({ p_whatsapp: '4333334444' })).erro, 'whatsapp')
  assert.equal((await entrar({ p_whatsapp: foneDeTeste(1), p_instagram: 'nome com espaço' })).erro, 'instagram')
  assert.equal((await entrar({ p_whatsapp: foneDeTeste(1), p_opt_in_whatsapp: false })).erro, 'autorizacao')
  assert.equal(await cadastro(foneDeTeste(1)), undefined)
  assert.equal((await entrar({ p_whatsapp: foneDeTeste(2), p_origem: '<script>' })).ok, true)
  assert.equal((await cadastro(foneDeTeste(2))).origem, 'site')
})

test('a página antiga, ainda em cache, continua gravando com o aceite que ela mostrou', async () => {
  const resposta = await como(db, 'anon', null, () => chamar(db, 'registrar_lista_espera', {
    p_nome: 'Pessoa do Cache', p_whatsapp: foneDeTeste(3), p_aceitou_regulamento: true, p_opt_in_whatsapp: true,
  }))
  assert.equal(resposta.ok, true)
  const { id } = await cadastro(foneDeTeste(3))
  assert.deepEqual(await linhas(db, 'select tipo, texto_aceito from public.consentimentos where lead_id = $1', [id]), [
    { tipo: 'whatsapp_opt_in', texto_aceito: TEXTO_OPTIN_WHATSAPP },
  ])
})

test('cadastro antigo que entra na lista ganha uma linha nova e a antiga fica igual', async () => {
  const [antigo] = await linhas(db, `select * from public.leads where email = 'antiga2@exemplo.test'`)
  assert.equal((await entrar({ p_nome: 'Cadastro Antigo Dois', p_whatsapp: antigo.whatsapp })).ok, true)
  assert.deepEqual((await linhas(db, 'select * from public.leads where id = $1', [antigo.id]))[0], antigo)
  assert.equal(await valor(db, `select count(*)::int from public.leads where whatsapp_normalizado = '43988880002'`), 1)
})

test('visitante e conta comum não leem nem escrevem na ficha', async () => {
  const { id } = await cadastro('43980000001')
  const tentativas = [
    `insert into public.crm_contatos (lead_id) values ('${id}')`,
    `update public.crm_contatos set etapa = 'assinou'`,
    `delete from public.crm_contatos`,
    `select public.atualizar_contato('${id}', 'assinou', null, null, null, null, 'site', '${visitante}')`,
    `insert into public.leads (nome, whatsapp, whatsapp_normalizado, status) values ('Sem Aceite', '43980009999', '43980009999', 'lista_espera')`,
  ]
  for (const [papel, uid] of [['anon', null], ['authenticated', visitante]] as const) {
    for (const sql of tentativas) {
      const erro = await erroDe(() => como(db, papel, uid, () => db.query(sql)))
      assert.match(erro, /permission denied|row-level security/, `${papel}: ${sql}`)
    }
  }
  assert.match(await erroDe(() => como(db, 'anon', null, () => linhas(db, 'select * from public.crm_contatos'))), /permission denied/)
  assert.deepEqual(await como(db, 'authenticated', visitante, () => linhas(db, 'select * from public.crm_contatos')), [])
  assert.deepEqual(await como(db, 'authenticated', visitante, () => linhas(db, 'select * from public.leads')), [])
  assert.equal((await cadastro('43980000001')).etapa, 'na_lista')
})

test('conta com o e-mail de outra pessoa não lê o cadastro dela', async () => {
  const mesmoEmail = await criarConta(db, 'antiga1@exemplo.test')
  assert.deepEqual(await como(db, 'authenticated', mesmoEmail, () => linhas(db, 'select * from public.leads')), [])
})

test('o operador lê tudo, mas só altera pela função do servidor', async () => {
  const lidos = await como(db, 'authenticated', operador, () => linhas(db, 'select * from public.crm_contatos'))
  assert.ok(lidos.length >= 4)
  const direto = await erroDe(() => como(db, 'authenticated', operador, () => db.query(`update public.crm_contatos set etapa = 'assinou'`)))
  assert.match(direto, /permission denied/)
  const pelaFuncao = await erroDe(() => como(db, 'authenticated', operador, () => db.query(
    `select public.atualizar_contato($1, 'assinou', null, null, null, null, 'site', $2)`, [lidos[0].lead_id, operador])))
  assert.match(pelaFuncao, /permission denied/)
})

test('o servidor grava etapa, motivo, observação e último contato, com histórico sem o texto livre', async () => {
  const { id } = await cadastro('43980000001')
  const hoje = await valor<string>(db, 'select public.hoje_do_clube()::text')
  const atualizar = (extra: Record<string, unknown> = {}) => como(db, 'service_role', null, () => chamar(db, 'atualizar_contato', {
    p_lead_id: id, p_etapa: 'agora_nao', p_motivo: 'preco', p_observacoes: ' Volta a falar em março ', p_ultimo_contato: hoje,
    p_instagram: 'https://www.instagram.com/pessoa.teste/?hl=pt', p_origem: 'sorteio-instagram', p_ator: operador, ...extra,
  }))
  assert.equal((await atualizar()).ok, true)
  const [ficha] = await linhas(db, `select instagram, origem, etapa, motivo_agora_nao, observacoes, ultimo_contato_em::text, atualizado_por from public.crm_contatos where lead_id = $1`, [id])
  assert.deepEqual(ficha, {
    instagram: 'pessoa.teste', origem: 'sorteio-instagram', etapa: 'agora_nao', motivo_agora_nao: 'preco',
    observacoes: 'Volta a falar em março', ultimo_contato_em: hoje, atualizado_por: operador,
  })
  const [historico] = await linhas(db, `select ator, antes, depois from public.auditoria where acao = 'contato_atualizado' and entidade_id = $1`, [id])
  assert.equal(historico.ator, operador)
  assert.equal(historico.antes.etapa, 'na_lista')
  assert.equal(historico.depois.etapa, 'agora_nao')
  assert.equal(JSON.stringify(historico).includes('março'), false)

  assert.equal(await erroDe(() => atualizar({ p_motivo: null })), 'motivo_do_agora_nao')
  assert.equal(await erroDe(() => atualizar({ p_etapa: 'fechado' })), 'etapa_invalida')
  assert.equal(await erroDe(() => atualizar({ p_origem: 'panfleto' })), 'origem_invalida')
  assert.equal(await erroDe(() => atualizar({ p_instagram: 'a b' })), 'instagram_invalido')
  assert.equal(await erroDe(() => atualizar({ p_ultimo_contato: '2999-01-01' })), 'data_futura')
  assert.equal(await erroDe(() => atualizar({ p_observacoes: 'x'.repeat(1001) })), 'anotacao_longa')
  assert.equal(await erroDe(() => atualizar({ p_lead_id: operador })), 'contato_inexistente')

  // Voltar para "conversando" limpa o motivo.
  await atualizar({ p_etapa: 'conversando' })
  assert.equal(await valor(db, 'select motivo_agora_nao from public.crm_contatos where lead_id = $1', [id]), null)
})

test('o operador também acompanha quem se cadastrou antes de existir a ficha', async () => {
  const antigo = await valor<string>(db, `select id from public.leads where email = 'antiga1@exemplo.test'`)
  await como(db, 'service_role', null, () => chamar(db, 'atualizar_contato', {
    p_lead_id: antigo, p_etapa: 'conversando', p_motivo: null, p_observacoes: null, p_ultimo_contato: null, p_instagram: null, p_origem: 'site', p_ator: operador,
  }))
  assert.equal(await valor(db, 'select etapa from public.crm_contatos where lead_id = $1', [antigo]), 'conversando')
})

test('origens, etapas, motivos e @ seguem a mesma lista no código e no banco', async () => {
  const regra = async (nome: string) => {
    const texto = await valor<string>(db, 'select pg_get_constraintdef(oid) from pg_constraint where conname = $1', [nome])
    return [...texto.matchAll(/'([^']+)'::text/g)].map((achado) => achado[1])
  }
  assert.deepEqual(await regra('crm_contatos_origem_check'), Object.keys(ORIGENS))
  assert.deepEqual(await regra('crm_contatos_etapa_check'), Object.keys(ETAPAS))
  assert.deepEqual(await regra('crm_contatos_motivo_agora_nao_check'), Object.keys(MOTIVOS_AGORA_NAO))
  const exemplos = ['@Nome.teste', 'nome_teste', ' @nome ', 'https://instagram.com/nome/', 'instagram.com/nome?igsh=1', 'm.instagram.com/nome', 'nome com espaço', '@', 'a'.repeat(31), 'olá', '']
  for (const exemplo of exemplos) {
    assert.equal(await valor(db, 'select public.instagram_normalizado($1)', [exemplo]), normalizarInstagram(exemplo) ?? null, exemplo)
  }
})
