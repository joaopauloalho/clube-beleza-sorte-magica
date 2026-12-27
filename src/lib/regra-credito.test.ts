import assert from 'node:assert/strict'
import { test } from 'node:test'
import { datasDoCiclo } from './ciclo'
import { fimDoCredito, fraseDoCredito, situacaoDoCredito } from './regra-credito'

const base = { dataSorteio: '2027-02-10', fimDoCredito: '2028-02-10' }

test('o crédito inteiro vale do dia do sorteio até 1 ano depois do primeiro sorteio', () => {
  assert.equal(situacaoDoCredito({ ...base, data: '2027-02-09' }).fase, 'antes_do_sorteio')
  assert.deepEqual(situacaoDoCredito({ ...base, data: '2027-02-10' }), { fase: 'liberado', ate: '2028-02-10' })
  assert.equal(situacaoDoCredito({ ...base, data: '2028-02-10' }).fase, 'liberado')
  assert.equal(situacaoDoCredito({ ...base, data: '2028-02-11' }).fase, 'vencido')
})

test('quem é sorteada em dezembro tem 2 meses para usar', () => {
  const tarde = { ...base, dataSorteio: '2027-12-10' }
  assert.equal(situacaoDoCredito({ ...tarde, data: '2027-12-10' }).fase, 'liberado')
  assert.equal(situacaoDoCredito({ ...tarde, data: '2028-02-11' }).fase, 'vencido')
})

test('o prazo é o mesmo em qualquer mês de sorteio, com ou sem calendário, e é o do painel', () => {
  const { fimDoCredito: noPainel } = datasDoCiclo('2027-02-10')
  assert.equal(noPainel, '2028-02-10')
  assert.equal(fimDoCredito([{ mes: 1, data_prevista: '2027-02-10' }], { data: '2027-12-10', mes: 11 }), noPainel)
  for (let mes = 1; mes <= 11; mes += 1) {
    assert.equal(fimDoCredito([], { data: `2027-${String(mes + 1).padStart(2, '0')}-10`, mes }), noPainel)
  }
})

test('a frase da integrante diz até quando ela pode usar', () => {
  assert.equal(fraseDoCredito({ fase: 'liberado', ate: '2028-02-10' }), 'Todo o saldo está liberado, até 10/02/2028.')
  assert.equal(fraseDoCredito({ fase: 'vencido', ate: '2028-02-10' }), 'O prazo do crédito terminou em 10/02/2028.')
})
