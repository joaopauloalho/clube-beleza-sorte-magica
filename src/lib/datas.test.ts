import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hojeEmSaoPaulo, maisTarde, primeiroDiaDoMes, somarDias, somarMeses, ultimoDiaDoMes } from './datas'

test('o dia do clube é o de Londrina, mesmo depois das 21h', () => {
  assert.equal(hojeEmSaoPaulo(new Date('2027-02-11T01:30:00Z')), '2027-02-10')
  assert.equal(hojeEmSaoPaulo(new Date('2027-02-11T03:00:00Z')), '2027-02-11')
})

test('contas de calendário viram mês, ano e ano bissexto', () => {
  assert.equal(somarDias('2027-12-10', 60), '2028-02-08')
  assert.equal(somarDias('2028-02-28', 1), '2028-02-29')
  assert.equal(primeiroDiaDoMes('2027-02-10', 11), '2028-01-01')
  assert.equal(ultimoDiaDoMes('2027-02-10', 11), '2028-01-31')
  assert.equal(ultimoDiaDoMes('2028-02-10'), '2028-02-29')
  assert.equal(primeiroDiaDoMes('2027-07-05T10:00:00-03:00'), '2027-07-01')
  assert.equal(somarMeses('2027-02-10', 12), '2028-02-10')
  assert.equal(somarMeses('2027-08-31', 6), '2028-02-29')
  assert.equal(maisTarde('2027-02-10', '2027-03-01'), '2027-03-01')
})
