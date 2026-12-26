import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizarInstagram, origemConhecida } from './lista-espera'

test('o link só aceita origem conhecida; o resto vira site', () => {
  assert.equal(origemConhecida('sorteio-instagram'), 'sorteio-instagram')
  assert.equal(origemConhecida(' Sorteio-Instagram '), 'sorteio-instagram')
  for (const estranha of ['ana@exemplo.test', '43988887777', 'toString', '', null, undefined]) assert.equal(origemConhecida(estranha), 'site')
})

test('o @ é opcional e aceita o jeito que a pessoa cola', () => {
  assert.equal(normalizarInstagram(''), null)
  assert.equal(normalizarInstagram('  '), null)
  assert.equal(normalizarInstagram('@Ana.Lima_1'), 'ana.lima_1')
  assert.equal(normalizarInstagram('https://www.instagram.com/ana.lima/?hl=pt'), 'ana.lima')
  assert.equal(normalizarInstagram('ana lima'), undefined)
  assert.equal(normalizarInstagram('@'), undefined)
  assert.equal(normalizarInstagram('a'.repeat(31)), undefined)
})
