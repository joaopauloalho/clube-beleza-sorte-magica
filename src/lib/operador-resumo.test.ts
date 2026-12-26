import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  chanceDoProximoSorteio,
  formatarPercentual,
  linkWhatsapp,
  mensagemDaLista,
  mensagemUltimaCobranca,
  mesPorExtenso,
  nomeDoMes,
  resumirGrupo,
  textoDoCanal,
} from './operador-resumo'

test('resumo do grupo separa em dia, atraso, canceladas e sorteadas', () => {
  const r = resumirGrupo([
    { status: 'ativo', mensalidade: 'em_dia', data_contemplacao: null },
    { status: 'ativo', mensalidade: 'em_dia', data_contemplacao: null },
    { status: 'inadimplente', mensalidade: 'em_atraso', data_contemplacao: null },
    { status: 'cancelado', mensalidade: 'em_atraso', data_contemplacao: null },
    { status: 'sorteado', mensalidade: 'em_dia', data_contemplacao: '2027-02-10' },
    { status: 'ativo', mensalidade: 'aguardando_primeira', data_contemplacao: null },
    { status: 'aguardando_grupo', mensalidade: 'aguardando_primeira', data_contemplacao: null },
  ])
  assert.deepEqual(r, { ocupadas: 6, emDia: 3, aguardandoPrimeira: 1, emAtraso: 1, canceladas: 1, sorteadas: 1, concorrem: 2 })
})

test('percentual em português com uma casa quando precisa', () => {
  assert.equal(formatarPercentual(4 / 37), '10,8%')
  assert.equal(formatarPercentual(0.1), '10%')
  assert.equal(formatarPercentual(1), '100%')
  assert.equal(formatarPercentual(0), '0%')
  assert.equal(chanceDoProximoSorteio(4, 37), '10,8%')
})

test('link do WhatsApp aceita celular brasileiro com ou sem 55 e recusa o resto', () => {
  assert.equal(linkWhatsapp('(43) 99999-1234', 'oi'), 'https://wa.me/5543999991234?text=oi')
  assert.equal(linkWhatsapp('+55 43 99999-1234', 'a b'), 'https://wa.me/5543999991234?text=a%20b')
  assert.equal(linkWhatsapp('4333331234', 'oi'), null)
  assert.equal(linkWhatsapp(null, 'oi'), null)
})

test('mensagem de última cobrança usa só o primeiro nome e não promete nada', () => {
  const m = mensagemUltimaCobranca('Fernanda Lima', 'R$ 75,00', 'abril')
  assert.match(m, /^Oi, Fernanda!/)
  assert.match(m, /R\$ 75,00/)
  assert.doesNotMatch(m, /ganhe|última chance|imperdível/i)
})

test('texto do Canal traz só números, chance real e a frase obrigatória', () => {
  const t = textoDoCanal('abril', [22, 3, 14, 37], 4, 37)
  assert.match(t, /Números sorteados: 03, 14, 22, 37\./)
  assert.match(t, /4 entre 37 em dia \(10,8%\)/)
  assert.match(t, /O crédito só existe se você for sorteada\./)
})

test('nome do mês', () => {
  assert.equal(nomeDoMes(0), 'janeiro')
  assert.equal(nomeDoMes(3), 'abril')
  assert.equal(nomeDoMes(13), 'fevereiro')
})

test('mensagem da lista só leva o link da adesão quando há vagas abertas', () => {
  const nova = { nome: 'Ana Lima', etapa: 'na_lista', temVaga: false } as const
  assert.equal(
    mensagemDaLista(nova, null),
    'Oi, Ana! Aqui é a Giulia, do Clube Uniquas. Vi que você entrou na lista de espera. Posso te contar como funciona?',
  )
  assert.match(mensagemDaLista(nova, 'https://site.test/adesao'), /vagas do grupo abriram.*https:\/\/site\.test\/adesao Qualquer/)
})

test('quem já conversou ou já tem vaga não recebe a apresentação de novo', () => {
  const oi = 'Oi, Ana! Aqui é a Giulia, do Clube Uniquas.'
  assert.equal(mensagemDaLista({ nome: 'Ana Lima', etapa: 'conversando', temVaga: false }, null), oi)
  assert.equal(mensagemDaLista({ nome: 'Ana Lima', etapa: 'assinou', temVaga: true }, null), oi)
  assert.equal(mensagemDaLista({ nome: 'Ana Lima', etapa: 'assinou', temVaga: true }, 'https://site.test/adesao'), oi)
})

test('mês por extenso não depende do fuso', () => {
  assert.equal(mesPorExtenso('2027-02-10'), 'fevereiro de 2027')
  assert.equal(mesPorExtenso('2028-01-01'), 'janeiro de 2028')
})
