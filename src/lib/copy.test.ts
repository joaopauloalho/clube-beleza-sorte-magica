import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { SORTEADAS_POR_MES } from './calendarioSorteio'
import { TAMANHO_MINIMO_DO_GRUPO, ULTIMO_MES_COM_SORTEIO } from './calendarioDoGrupo'
import {
  imaginePrimeiraMensalidade, LINHA_CHANCE, LINHA_DE_APOIO, LINHA_SORTEIO, PASSOS, REGRA_SORTEIO, REGRAS_DO_CREDITO,
  TEXTO_OPTIN_LISTA, TEXTO_OPTIN_WHATSAPP,
} from './copy'
import { GROUP_SIZE, PLANS } from './plans'
import { MENSALIDADES_PARA_O_RESTANTE, PRAZO_DO_CREDITO_EM_DIAS } from './regra-credito'
import { REGULAMENTO, TEXTO_REGULAMENTO } from './regulamento'

const raiz = join(fileURLToPath(new URL('.', import.meta.url)), '../..')
const proibido = /dobra|dia seguinte|poucos dias|logo em seguida|vai ganhar|m\/12/i

test('a frase usa o valor de cada plano e não promete prazo nem garantia', () => {
  const porSlug = Object.fromEntries(PLANS.map((plano) => [plano.slug, imaginePrimeiraMensalidade(plano.mensalidade, plano.credito)]))
  assert.match(porSlug.radiante, /99/)
  assert.match(porSlug.radiante, /1\.500/)
  assert.match(porSlug.suprema, /149/)
  assert.match(porSlug.suprema, /2\.400/)
  for (const frase of Object.values(porSlug)) {
    assert.match(frase, /Imagine pagar/)
    assert.match(frase, /poder ser sorteada/)
    assert.match(frase, /primeiro sorteio/)
    assert.equal(proibido.test(frase), false)
  }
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
  for (const texto of [TEXTO_REGULAMENTO, REGRA_SORTEIO, PASSOS[3].descricao]) assert.ok(texto.includes(prazo), texto)
})

test('os números escritos nos textos são os das regras', () => {
  const porMes = [...new Set(SORTEADAS_POR_MES.filter((n) => n > 0))].sort().join(' ou ')
  assert.ok(REGRA_SORTEIO.includes(`Até ${GROUP_SIZE} pessoas`))
  assert.ok(REGRA_SORTEIO.includes(`${porMes} sorteadas por mês`))
  assert.ok(TEXTO_REGULAMENTO.includes(`no máximo ${GROUP_SIZE} integrantes`))
  assert.ok(TEXTO_REGULAMENTO.includes(`Com ${GROUP_SIZE} integrantes, são ${porMes} por mês`))
  assert.ok(TEXTO_REGULAMENTO.includes(`a partir de ${TAMANHO_MINIMO_DO_GRUPO} integrantes`))
  assert.ok(PASSOS[1].descricao.includes(`até ${GROUP_SIZE} vagas`))
  assert.ok(PASSOS[1].descricao.includes(`A partir de ${TAMANHO_MINIMO_DO_GRUPO} pessoas`))
  const credito = REGULAMENTO.find((secao) => secao.id === 'credito')?.itens.join(' ') ?? ''
  assert.ok(credito.includes(`${MENSALIDADES_PARA_O_RESTANTE}ª mensalidade`))
  assert.equal(credito.match(/\d+ dias/g)?.every((prazo) => prazo === `${PRAZO_DO_CREDITO_EM_DIAS} dias`), true)
  const curtas = REGRAS_DO_CREDITO.map((regra) => `${regra.titulo} ${regra.descricao}`).join(' ')
  assert.ok(curtas.includes(`${MENSALIDADES_PARA_O_RESTANTE}ª mensalidade`))
  assert.equal(curtas.match(/\d+ dias/g)?.every((prazo) => prazo === `${PRAZO_DO_CREDITO_EM_DIAS} dias`), true)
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
