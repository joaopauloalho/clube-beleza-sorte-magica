import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SORTEADAS_POR_MES } from './calendarioSorteio'
import { GROUP_SIZE } from './plans'

test('as 50 pessoas do grupo cheio são sorteadas uma vez até o mês 11', () => {
  assert.deepEqual([...SORTEADAS_POR_MES], [5, 5, 4, 5, 4, 5, 4, 5, 4, 5, 4, 0])
  assert.equal(SORTEADAS_POR_MES.reduce((soma, n) => soma + n, 0), GROUP_SIZE)
})
