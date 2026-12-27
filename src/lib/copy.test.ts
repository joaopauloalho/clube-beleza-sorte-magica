import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { SORTEADAS_POR_MES } from './calendarioSorteio'
import { TAMANHO_MINIMO_DO_GRUPO, ULTIMO_MES_COM_SORTEIO } from './calendarioDoGrupo'
import {
  fraseAMais, frasePorDia, LINHA_CHANCE, LINHA_DE_APOIO, LINHA_SORTEIO, PASSOS, PRAZO_DO_CREDITO, REGRA_SORTEIO,
  TEXTO_OPTIN_LISTA, TEXTO_OPTIN_WHATSAPP,
} from './copy'
import { GROUP_SIZE, PLANS } from './plans'
import { ofertaDoPlano } from './procedimentos'
import { REGULAMENTO, TEXTO_REGULAMENTO } from './regulamento'

const raiz = join(fileURLToPath(new URL('.', import.meta.url)), '../..')
const proibido = /dobra|dia seguinte|poucos dias|logo em seguida|vai ganhar|m\/12/i

test('as frases de valor são verdade em cada plano', () => {
  const frases = Object.fromEntries(PLANS.map((plano) => [plano.slug, [fraseAMais(ofertaDoPlano(plano).recebe - plano.total12), frasePorDia(plano.mensalidade)]]))
  assert.match(frases.suprema[0], /^Quase R\$\s1\.000 além/)
  assert.match(frases.radiante[0], /^Mais de R\$\s500 além/)
  assert.match(frases.suprema[1], /^Menos de R\$\s5 por dia$/)
  assert.match(frases.radiante[1], /^Menos de R\$\s4 por dia$/)
  assert.match(LINHA_SORTEIO, /regulamento/)
  assert.match(LINHA_CHANCE, /aumenta/)
  assert.equal(proibido.test(LINHA_CHANCE), false)
})

test('pendências não aparecem para o público nem para a integrante', () => {
  const arquivos = [
    'src/pages/Index.tsx',
    'src/pages/Adesao.tsx',
    'src/pages/Area.tsx',
    'src/pages/Entrar.tsx',
    'src/pages/ListaEspera.tsx',
    'src/pages/Regulamento.tsx',
    'src/lib/regulamento.ts',
    'api/_lib/cobranca.ts',
  ]
  for (const arquivo of arquivos) {
    assert.equal(/A_DEFINIR|A DEFINIR/.test(readFileSync(join(raiz, arquivo), 'utf8')), false, arquivo)
  }
  for (const texto of [TEXTO_OPTIN_WHATSAPP, TEXTO_OPTIN_LISTA]) assert.equal(texto.includes('A DEFINIR'), false)
})

test('o prazo do sorteio é o mesmo no aceite, na regra pública e no calendário', () => {
  const prazo = `até o mês ${ULTIMO_MES_COM_SORTEIO}`
  for (const texto of [TEXTO_REGULAMENTO, REGRA_SORTEIO]) assert.ok(texto.includes(prazo), texto)
})

test('os números escritos nos textos são os das regras', () => {
  const porMes = [...new Set(SORTEADAS_POR_MES.filter((n) => n > 0))].sort().join(' ou ')
  assert.ok(REGRA_SORTEIO.includes(`Até ${GROUP_SIZE} pessoas`))
  assert.ok(REGRA_SORTEIO.includes(`${porMes} sorteadas por mês`))
  assert.ok(TEXTO_REGULAMENTO.includes(`no máximo ${GROUP_SIZE} integrantes`))
  assert.ok(TEXTO_REGULAMENTO.includes(`Com ${GROUP_SIZE} integrantes, são ${porMes} por mês`))
  assert.ok(TEXTO_REGULAMENTO.includes(`a partir de ${TAMANHO_MINIMO_DO_GRUPO} integrantes`))
  const credito = REGULAMENTO.find((secao) => secao.id === 'credito')?.itens.join(' ') ?? ''
  assert.ok(credito.includes(PRAZO_DO_CREDITO))
  for (const texto of [credito, PASSOS[3].descricao]) assert.match(texto, /crédito inteiro/)
  // Os passos são curtos: o prazo do crédito precisa continuar nas perguntas da página.
  assert.match(readFileSync(join(raiz, 'src/pages/Index.tsx'), 'utf8'), /\$\{PRAZO_DO_CREDITO\}/)
})

test('as telas públicas não mostram a conta da chance nem a frase de dobrar', () => {
  const arquivos = [
    'src/pages/Index.tsx',
    'src/pages/Adesao.tsx',
    'src/pages/Area.tsx',
    'src/pages/ListaEspera.tsx',
    'src/pages/Regulamento.tsx',
    'src/components/PlanosGrid.tsx',
    'src/components/GrupoVivo.tsx',
    'src/components/CaminhoDoCredito.tsx',
    'src/lib/copy.ts',
    'src/lib/regulamento.ts',
  ]
  for (const arquivo of arquivos) {
    const texto = readFileSync(join(raiz, arquivo), 'utf8')
    assert.equal(proibido.test(texto), false, arquivo)
    assert.equal(texto.includes('Chance:'), false, arquivo)
  }
  assert.equal(proibido.test(LINHA_DE_APOIO), false)
})
