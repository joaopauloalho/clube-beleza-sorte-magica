import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filtrarElegiveis, quantidadeDoMes, sortear, type MembroParaSorteio } from './sorteio'

function membro(parcial: Partial<MembroParaSorteio> & Pick<MembroParaSorteio, 'id' | 'cota'>): MembroParaSorteio {
  return {
    emDia: true,
    jaSorteado: false,
    status: 'ativo',
    ...parcial,
  }
}

test('sai quem não está em dia, quem já foi sorteada e quem não está ativa', () => {
  const lista = filtrarElegiveis([
    membro({ id: 'a', cota: 2 }),
    membro({ id: 'b', cota: 1, emDia: false }),
    membro({ id: 'c', cota: 3, jaSorteado: true }),
    membro({ id: 'd', cota: 4, status: 'inadimplente' }),
    membro({ id: 'e', cota: 5, status: 'cancelado' }),
    membro({ id: 'f', cota: 6, status: 'aguardando_grupo' }),
  ])
  assert.deepEqual(lista.map((item) => item.membroId), ['a'])
})

test('sorteia sem repetir e nunca mais gente do que concorre', () => {
  const elegiveis = filtrarElegiveis([1, 2, 3, 4, 5, 6].map((cota) => membro({ id: `m${cota}`, cota })))
  const sequencia = [0.99, 0, 0.5]
  assert.deepEqual(sortear(elegiveis, 3, () => sequencia.shift() ?? 0).map((item) => item.cota), [6, 1, 4])
  const todas = sortear(elegiveis, 9, Math.random)
  assert.equal(new Set(todas.map((item) => item.membroId)).size, 6)
  assert.equal(sortear(elegiveis, 0, Math.random).length, 0)
})

test('a quantidade vem do calendário do grupo, e no mês 11 saem todas as que restam', () => {
  assert.equal(quantidadeDoMes(1, 5, 50), 5)
  assert.equal(quantidadeDoMes(3, 4, 2), 2)
  assert.equal(quantidadeDoMes(5, 0, 20), 0)
  assert.equal(quantidadeDoMes(11, 4, 7), 7)
  assert.equal(quantidadeDoMes(11, 4, 0), 0)
})
