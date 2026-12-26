import assert from 'node:assert/strict'
import { test } from 'node:test'
import { planosCanonicos, planosDoBanco } from './planos-publicos'

test('Suprema vem primeiro, em destaque, e os nomes da tela não levam "Beleza"', () => {
  assert.deepEqual(planosCanonicos().map((plano) => [plano.nomeCurto, plano.destaque]), [['Suprema', true], ['Radiante', false]])
})

test('os valores do banco valem para a tela; linha que falta fica com o valor do código', () => {
  const [suprema, radiante] = planosDoBanco([
    { nome: 'Beleza Radiante', slug: 'radiante', preco: '79', credito_sorteio: '1200', preco_membro_pct: '15', destaque: false },
    { nome: 'Beleza Essencial', slug: 'essencial', preco: '50', credito_sorteio: '700', preco_membro_pct: '10', destaque: false },
  ])
  assert.deepEqual([radiante.mensalidade, radiante.total12, radiante.credito, radiante.desconto], [79, 948, 1200, 0.15])
  assert.deepEqual([suprema.mensalidade, suprema.credito], [149, 2400])
  assert.equal(planosDoBanco([]).length, 2)
})
