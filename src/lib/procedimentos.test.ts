import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatarReais } from './format'
import { PLANS } from './plans'
import {
  economia,
  exemploDoCredito,
  fraseEconomia,
  GRUPOS_PROCEDIMENTOS,
  ofertaDoPlano,
  precoNoPlano,
  procedimentoPorId,
  procedimentosEmDestaque,
} from './procedimentos'

const todos = GRUPOS_PROCEDIMENTOS.flatMap((grupo) => grupo.itens)

test('a tabela curta tem os 7 procedimentos na ordem pedida', () => {
  assert.deepEqual(procedimentosEmDestaque().map((item) => item.nome), [
    'Peeling',
    'Microagulhamento',
    'Limpeza de pele',
    'Botox feminino',
    'Botox masculino',
    'Bioestimulador',
    'Preenchimento',
  ])
  assert.equal(todos.some((item) => /revitaliza/i.test(item.nome)), false)
})

test('os preços são os recebidos e a economia é tabela menos o plano', () => {
  const toxina = procedimentoPorId('toxina-botulinica')
  assert.equal(toxina.tabela, 1249)
  assert.equal(toxina.suprema, 999)
  assert.equal(economia(toxina.tabela, toxina.suprema), 250)
  assert.equal(fraseEconomia(toxina.tabela, toxina.suprema), `você economiza ${formatarReais(250)}`)
  assert.equal(JSON.stringify(GRUPOS_PROCEDIMENTOS).includes('material'), false)
})

test('o preço de membro é a tabela com o desconto do plano, a menos do arredondamento', () => {
  for (const plano of PLANS) {
    for (const item of todos) {
      const exato = item.tabela * (1 - plano.precoMembro)
      assert.ok(Math.abs(precoNoPlano(item, plano.slug) - exato) < 1.01, `${plano.slug} ${item.id}`)
    }
  }
})

test('a entrada e o bônus de cada plano', () => {
  const porSlug = Object.fromEntries(PLANS.map((plano) => [plano.slug, ofertaDoPlano(plano)]))
  assert.deepEqual(porSlug.radiante, { slug: 'radiante', pagaAno: 1188, entradaNome: 'Peeling', entradaTabela: 249, credito: 1500, bonus: 312 })
  assert.deepEqual(porSlug.suprema, { slug: 'suprema', pagaAno: 1788, entradaNome: 'Microagulhamento', entradaTabela: 349, credito: 2400, bonus: 612 })
})

test('os exemplos do que o crédito cobre cabem no crédito do plano', () => {
  assert.deepEqual(exemploDoCredito('suprema').itens.map((item) => [item.nome, item.preco]), [
    ['Botox feminino', 999], ['Preenchimento', 878], ['Microagulhamento', 279], ['Peeling', 199],
  ])
  assert.equal(exemploDoCredito('suprema').total, 2355)
  assert.equal(exemploDoCredito('suprema').totalNaTabela, 2944)
  assert.equal(exemploDoCredito('radiante').total, 1461)
  assert.equal(exemploDoCredito('radiante').totalNaTabela, 1718)
  for (const plano of PLANS) assert.ok(exemploDoCredito(plano.slug).total <= plano.credito, plano.slug)
})
