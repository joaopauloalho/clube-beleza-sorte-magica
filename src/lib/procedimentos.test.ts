import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatarReais } from './format'
import {
  aproximarMilhar,
  economia,
  exemploAnoSuprema,
  fraseBonusSuprema,
  fraseEconomia,
  GRUPOS_PROCEDIMENTOS,
  ofertaDoPlano,
  procedimentoPorId,
  procedimentosEmDestaque,
} from './procedimentos'
import { bonusEmServicos, PLANS } from './plans'

test('a tabela curta tem os 7 procedimentos na ordem pedida', () => {
  assert.deepEqual(procedimentosEmDestaque().map((item) => item.nome), [
    'Peeling',
    'Microagulhamento',
    'Limpeza de pele',
    'Botox feminino',
    'Botox masculino',
    'Bioestimulador',
    'Preenchimento',
  ])
  assert.equal(procedimentosEmDestaque().some((item) => /revitaliza/i.test(item.nome)), false)
})

test('o restante só existe nos grupos completos', () => {
  const curtos = new Set(procedimentosEmDestaque().map((item) => item.id))
  const soNaCompleta = GRUPOS_PROCEDIMENTOS.flatMap((grupo) => grupo.itens).filter((item) => !curtos.has(item.id)).map((item) => item.nome)
  assert.deepEqual(soNaCompleta, [
    'Toxina 1 área',
    'Toxina full face',
    'Protocolo noiva',
    'Microagulhamento com PDRN',
    'Microagulhamento + Peeling',
    'Skinbooster',
  ])
})

test('os preços são os recebidos e a economia é tabela menos o plano', () => {
  const toxina = procedimentoPorId('toxina-botulinica')
  assert.equal(toxina.tabela, 1249)
  assert.equal(toxina.suprema, 999)
  assert.equal(economia(toxina.tabela, toxina.suprema), 250)
  assert.equal(fraseEconomia(toxina.tabela, toxina.suprema), `você economiza ${formatarReais(250)}`)
  assert.equal(JSON.stringify(GRUPOS_PROCEDIMENTOS).includes('material'), false)
  assert.equal(/revitaliza/i.test(JSON.stringify(GRUPOS_PROCEDIMENTOS)), false)
})

test('o ganho da assinatura não se mistura com o crédito do sorteio', () => {
  const porSlug = Object.fromEntries(PLANS.map((plano) => [plano.slug, ofertaDoPlano({ ...plano, nomeCurto: plano.nome.replace(/^Beleza\s+/, ''), desconto: plano.precoMembro })]))
  assert.equal(porSlug.essencial.ganhoNome, 'Limpeza de pele')
  assert.equal(porSlug.essencial.ganhoTabela, 220)
  assert.equal(porSlug.essencial.credito, 700)
  assert.equal(porSlug.essencial.bonus, 100)
  assert.equal(porSlug.essencial.soma, 920)
  assert.equal(porSlug.essencial.soma - porSlug.essencial.pagaAno, 320)
  assert.equal(porSlug.radiante.ganhoNome, 'Peeling')
  assert.equal(porSlug.radiante.ganhoTabela, 249)
  assert.equal(porSlug.radiante.credito, 1200)
  assert.equal(porSlug.radiante.bonus, 300)
  assert.equal(porSlug.radiante.soma, 1449)
  assert.equal(porSlug.radiante.soma - porSlug.radiante.pagaAno, 549)
  assert.equal(porSlug.suprema.ganhoTabela + porSlug.suprema.bonus, 849)
  assert.equal(porSlug.suprema.soma - porSlug.suprema.pagaAno, 849)
  assert.equal(porSlug.suprema.ganhoNome, 'Microagulhamento')
  assert.equal(porSlug.suprema.soma, 2049)
  assert.match(porSlug.suprema.aproximado ?? '', /^mais de R\$\s2\.000$/)
  assert.match(aproximarMilhar(1960) ?? '', /^quase R\$\s2\.000$/)
  assert.equal(aproximarMilhar(2000), null)
  assert.equal(porSlug.essencial.aproximado, null)
  assert.equal(porSlug.radiante.aproximado, null)
  for (const oferta of Object.values(porSlug)) {
    assert.equal(oferta.credito, oferta.soma - oferta.ganhoTabela)
  }
})

test('o ano de exemplo da Suprema soma tabela, mensalidade e o complemento do crédito', () => {
  const ano = exemploAnoSuprema()
  assert.equal(ano.usoCredito, 999 + 878)
  assert.equal(ano.completa, 177)
  assert.equal(ano.recebeu, 349 + 249 + 1249 + 1097 + 220 + 1800)
  assert.equal(ano.investiu, 1200 + 199 + 177 + 176 + 1440)
  assert.equal(ano.economizou, ano.recebeu - ano.investiu)
})

test('o texto da Suprema só diz metade quando o bônus cobre metade da toxina', () => {
  const suprema = PLANS.find((plano) => plano.slug === 'suprema')
  assert.ok(suprema)
  const bonus = bonusEmServicos(suprema.credito, suprema.total12)
  const frase = fraseBonusSuprema(bonus)
  assert.match(frase, /Botox feminino/)
  assert.match(frase, /metade/)
  assert.match(frase, /999/)
  assert.match(frase, /1\.249/)
  assert.equal(fraseBonusSuprema(100).includes('metade'), false)
})
