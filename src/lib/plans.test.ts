import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bonusEmServicos, frasePorDia, getPlanBySlug, GROUP_SIZE, PLANS, precoEmCentavos } from './plans'
import { formatarReais } from './format'

test('há dois planos à venda, com a Suprema na frente e em destaque', () => {
  assert.deepEqual(PLANS.map((plano) => [plano.slug, plano.mensalidade, plano.total12, plano.credito, plano.bonusClinica, plano.precoMembro, plano.destaque]), [
    ['suprema', 149, 1788, 2400, 0.34, 0.2, true],
    ['radiante', 99, 1188, 1500, 0.26, 0.15, false],
  ])
  assert.equal(GROUP_SIZE, 50)
})

test('o total de 12 meses é a mensalidade vezes 12', () => {
  for (const plano of PLANS) assert.equal(plano.total12, plano.mensalidade * 12)
})

test('o bônus em serviços é o crédito menos as 12 mensalidades', () => {
  assert.deepEqual(
    PLANS.map((plano) => bonusEmServicos(plano.credito, plano.total12)),
    [612, 312],
  )
  for (const plano of PLANS) {
    assert.equal(plano.bonusClinica, Math.round((bonusEmServicos(plano.credito, plano.total12) / plano.total12) * 100) / 100)
  }
})

test('o preço por dia divide a mensalidade por 30', () => {
  assert.equal(frasePorDia(99), `${formatarReais(3.3)} por dia`)
  assert.equal(frasePorDia(149), `menos de ${formatarReais(5)} por dia`)
  assert.equal(frasePorDia(100), `${formatarReais(3.33)} por dia`)
})

test('a migration da Suprema só troca o crédito de 1600 para 1700', () => {
  const raiz = join(fileURLToPath(new URL('.', import.meta.url)), '../..')
  const sql = readFileSync(join(raiz, 'supabase/migrations/20261111040200_credito_suprema_1700.sql'), 'utf8')
  assert.match(sql, /where nome = 'Beleza Suprema'/)
  assert.match(sql, /and credito_sorteio = 1600/)
  assert.match(sql, /set credito_sorteio = 1700/)
  assert.equal(/update\s+public\.leads/i.test(sql), false)
  assert.equal(/delete\s+from/i.test(sql), false)
})

test('a migration da Radiante só troca o crédito de 1350 para 1200', () => {
  const raiz = join(fileURLToPath(new URL('.', import.meta.url)), '../..')
  const sql = readFileSync(join(raiz, 'supabase/migrations/20261111053000_credito_radiante_1200.sql'), 'utf8')
  assert.match(sql, /where nome = 'Beleza Radiante'/)
  assert.match(sql, /and credito_sorteio = 1350/)
  assert.match(sql, /set credito_sorteio = 1200/)
  assert.equal(/update\s+public\.leads/i.test(sql), false)
  assert.equal(/delete\s+from/i.test(sql), false)
})

test('busca por slug e centavos', () => {
  assert.equal(getPlanBySlug('radiante')?.nome, 'Beleza Radiante')
  assert.equal(getPlanBySlug('essencial'), undefined)
  assert.equal(precoEmCentavos(149), 14900)
  assert.equal(precoEmCentavos(1125), 112500)
})
