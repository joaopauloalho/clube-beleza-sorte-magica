import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calendarioPadrao } from './calendarioDoGrupo'
import { estadoDoMes, MESES_DO_CICLO, quantidadesPorMes, SORTEADAS_POR_MES } from './calendarioSorteio'
import { GROUP_SIZE } from './plans'

test('as 50 pessoas do grupo cheio são sorteadas uma vez até o mês 11', () => {
  assert.deepEqual([...SORTEADAS_POR_MES], [5, 5, 4, 5, 4, 5, 4, 5, 4, 5, 4, 0])
  assert.equal(SORTEADAS_POR_MES.reduce((soma, n) => soma + n, 0), GROUP_SIZE)
})

test('a chance do mês é sorteadas dividido por quem ainda concorre', () => {
  assert.deepEqual(estadoDoMes(1), { mes: 1, antes: 0, noMes: 5, concorrem: 50, chance: 5 / 50 })
  assert.deepEqual(estadoDoMes(4), { mes: 4, antes: 14, noMes: 5, concorrem: 36, chance: 5 / 36 })
  assert.deepEqual(estadoDoMes(11), { mes: 11, antes: 46, noMes: 4, concorrem: 4, chance: 1 })
})

test('no mês 12 todas já foram sorteadas e não há sorteio', () => {
  assert.deepEqual(estadoDoMes(MESES_DO_CICLO), { mes: 12, antes: 50, noMes: 0, concorrem: 0, chance: 0 })
})

test('a frase da quantidade por mês sai do calendário', () => {
  assert.equal(quantidadesPorMes(SORTEADAS_POR_MES), '4 ou 5')
  assert.equal(quantidadesPorMes(calendarioPadrao(12)), '1 ou 2')
  assert.equal(quantidadesPorMes(calendarioPadrao(33)), '3')
})

test('mês fora do ciclo é recusado', () => {
  assert.throws(() => estadoDoMes(0))
  assert.throws(() => estadoDoMes(13))
  assert.throws(() => estadoDoMes(2.5))
})
