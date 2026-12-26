import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lerTudo } from './ler-tudo'

test('lê além das 1.000 linhas que o Supabase devolve por vez', async () => {
  const banco = Array.from({ length: 2300 }, (_, numero) => numero)
  const pedidos: [number, number][] = []
  const lido = await lerTudo<number>(async (de, ate) => {
    pedidos.push([de, ate])
    return { data: banco.slice(de, ate + 1), error: null }
  })
  assert.deepEqual(pedidos, [[0, 999], [1000, 1999], [2000, 2999]])
  assert.deepEqual(lido, { data: banco, error: null })
})

test('uma página com erro volta como erro, e não como lista incompleta', async () => {
  const lido = await lerTudo<number>(async (de) => de === 0
    ? { data: Array.from({ length: 1000 }, () => 1), error: null }
    : { data: null, error: { message: 'falhou' } })
  assert.equal(lido.error?.message, 'falhou')
})
