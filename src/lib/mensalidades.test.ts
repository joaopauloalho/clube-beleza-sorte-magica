import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mesEmAberto, mesesPagos, mesesVencidos, situacaoDaMensalidade, situacoesPorMembro } from './mensalidades'

const primeiroSorteio = '2027-02-10'
const pago = (competencia: string | null, created_at = '2027-02-05T10:00:00-03:00') => ({ status: 'pago', competencia, created_at })

test('a mensalidade vence no dia 5 e só conta como atraso no dia 6', () => {
  assert.deepEqual(mesesVencidos(primeiroSorteio, '2027-02-05'), [])
  assert.deepEqual(mesesVencidos(primeiroSorteio, '2027-02-06'), ['2027-02-01'])
  assert.equal(mesesVencidos(primeiroSorteio, '2028-06-01').length, 12)
  assert.deepEqual(mesesVencidos(null, '2027-06-01'), [])
})

test('antes de vencer ninguém está em atraso, e sem a primeira ninguém está em dia', () => {
  const em = (hoje: string, pagamentos: ReturnType<typeof pago>[]) => situacaoDaMensalidade({ pagamentos, primeiroSorteio, hoje })
  assert.equal(em('2027-02-05', []), 'aguardando_primeira')
  assert.equal(em('2027-02-06', []), 'em_atraso')
  assert.equal(em('2027-02-06', [pago('2027-02-01')]), 'em_dia')
  assert.equal(em('2027-03-06', [pago('2027-02-01')]), 'em_atraso')
  assert.equal(em('2027-03-06', [pago('2027-03-01')]), 'em_atraso')
  assert.equal(em('2027-03-06', [pago('2027-02-01'), pago('2027-03-09')]), 'em_dia')
})

test('pagamento estornado não conta, repetido no mês conta uma vez e sem competência usa a data', () => {
  assert.deepEqual(mesesPagos([pago('2027-02-01'), pago('2027-02-20'), { ...pago('2027-03-01'), status: 'estornado' }, pago(null, '2027-04-05T10:00:00-03:00')]), ['2027-02-01', '2027-04-01'])
})

test('pagamento novo quita o mês mais antigo em aberto', () => {
  assert.equal(mesEmAberto(primeiroSorteio, []), '2027-02-01')
  assert.equal(mesEmAberto(primeiroSorteio, [pago('2027-02-01'), pago('2027-04-01')]), '2027-03-01')
  assert.equal(mesEmAberto(primeiroSorteio, Array.from({ length: 12 }, (_, i) => pago(`${i < 11 ? 2027 : 2028}-${String(((i + 1) % 12) + 1).padStart(2, '0')}-01`))), null)
  assert.equal(mesEmAberto(null, []), null)
})

test('cada integrante usa o calendário do próprio grupo', () => {
  const situacoes = situacoesPorMembro({
    membros: [{ id: 'a', grupo_id: 'g1' }, { id: 'b', grupo_id: 'g2' }, { id: 'c', grupo_id: 'sem-calendario' }],
    pagamentos: [{ membro_id: 'a', ...pago('2027-02-01') }],
    calendarios: [{ grupo_id: 'g1', mes: 1, data_prevista: '2027-02-10' }, { grupo_id: 'g2', mes: 1, data_prevista: '2027-01-10' }],
    hoje: '2027-02-10',
  })
  assert.deepEqual([...situacoes], [['a', 'em_dia'], ['b', 'em_atraso'], ['c', 'aguardando_primeira']])
})
