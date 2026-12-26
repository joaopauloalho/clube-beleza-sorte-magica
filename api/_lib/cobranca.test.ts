import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PIX_NAO_LIBERADO } from '../../src/lib/copy'
import { exigirDevMode, ForaDoModoTesteError, lerDevMode } from './abacatepay'
import { PLANS } from '../../src/lib/plans'
import { corpoAssinaturaPix, corpoProdutoMensal, decidirCobranca, idDoProduto, pixAutomaticoLigado } from './cobranca'

test('não cobra antes de o grupo começar nem com a flag desligada', () => {
  const antes = decidirCobranca({ grupoIniciado: false, pixAutomaticoLigado: true })
  assert.equal(antes.cobrar, false)
  assert.equal(antes.motivo, 'grupo_nao_iniciado')
  const desligada = decidirCobranca({ grupoIniciado: true, pixAutomaticoLigado: false })
  assert.equal(desligada.cobrar, false)
  assert.equal(desligada.aviso, PIX_NAO_LIBERADO)
  assert.equal(decidirCobranca({ grupoIniciado: true, pixAutomaticoLigado: true }).cobrar, true)
  assert.equal(pixAutomaticoLigado({} as NodeJS.ProcessEnv), false)
  assert.equal(pixAutomaticoLigado({ ABACATEPAY_PIX_AUTOMATICO_ENABLED: 'true' } as NodeJS.ProcessEnv), true)
  assert.equal(pixAutomaticoLigado({ ABACATEPAY_PIX_AUTOMATICO_ENABLED: 'false' } as NodeJS.ProcessEnv), false)
})

test('cada plano tem o seu produto, e preço novo nunca reaproveita o identificador antigo', () => {
  assert.deepEqual(PLANS.map((plano) => idDoProduto(plano.slug, plano.mensalidade)), ['clube-uniquas-suprema-mensal-149', 'clube-uniquas-radiante-mensal-99'])
  assert.notEqual(idDoProduto('radiante', 99), idDoProduto('radiante', 79))
  assert.equal(PLANS.some((plano) => idDoProduto(plano.slug, plano.mensalidade) === `clube-beleza-${plano.slug}-mensal`), false)
})

test('assinatura PIX tem um produto mensal e não manda cupom nem trial', () => {
  const produto = corpoProdutoMensal({ externalId: idDoProduto('radiante', 99), nome: 'Beleza Radiante mensal', precoCentavos: 9900 })
  assert.equal(produto.cycle, 'MONTHLY')
  assert.equal('trialDays' in produto, false)
  const corpo = corpoAssinaturaPix({
    productId: 'prod_1',
    externalId: 'membro-1',
    customerId: 'cust_1',
    completionUrl: 'https://app.example/area',
    returnUrl: 'https://app.example/adesao',
  })
  assert.deepEqual(corpo.methods, ['PIX'])
  assert.deepEqual(corpo.items, [{ id: 'prod_1', quantity: 1 }])
  assert.equal('coupons' in corpo, false)
  assert.equal('trialDays' in corpo, false)
})

test('resposta fora de devMode é recusada', () => {
  assert.equal(lerDevMode({ data: { devMode: true } }), true)
  assert.equal(lerDevMode({ devMode: false }), false)
  assert.throws(() => exigirDevMode({ data: { id: 'prod_1', devMode: false } }), ForaDoModoTesteError)
})
