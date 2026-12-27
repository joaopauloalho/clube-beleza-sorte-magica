import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { datasDoCiclo, DIA_PAGAMENTO, DIA_SORTEIO, fraseDoCiclo, primeirosSorteiosPossiveis } from './ciclo'
import { LISTA_SERVICOS_PLACEHOLDER, SERVICOS_DO_CLUBE } from './servicos'

test('o ciclo público usa um único par de dias e não garante o prêmio', () => {
  assert.equal(DIA_PAGAMENTO, 5)
  assert.equal(DIA_SORTEIO, 10)
  assert.match(fraseDoCiclo(), /dia 5/)
  assert.match(fraseDoCiclo(), /dia 10/)
  assert.match(fraseDoCiclo(), /pode ser sorteada/)
  assert.equal(/vai ganhar|R\$/.test(fraseDoCiclo()), false)
})

test('a página inicial não escreve preço nem crédito, e a lista de serviços está vazia', () => {
  assert.equal(SERVICOS_DO_CLUBE.length, 0)
  assert.equal(LISTA_SERVICOS_PLACEHOLDER, '[A DEFINIR: lista de serviços]')
  const raiz = join(fileURLToPath(new URL('.', import.meta.url)), '../..')
  const pagina = readFileSync(join(raiz, 'src/pages/Index.tsx'), 'utf8')
  assert.equal(/2\.?400|1\.?500|\b149\b|\b99\b/.test(pagina), false, 'preço e crédito vêm do plano, não do texto da página')
  assert.match(pagina, /REGRA_SORTEIO/)
})

test('as mensalidades cabem em 12 meses e o crédito vai até 1 ano depois do primeiro sorteio', () => {
  assert.deepEqual(datasDoCiclo('2027-02-10'), {
    primeiraMensalidade: '2027-02-05',
    primeiroSorteio: '2027-02-10',
    ultimoSorteio: '2027-12-10',
    ultimaMensalidade: '2028-01-05',
    fimDoCredito: '2028-02-10',
  })
})

test('o grupo só pode começar em um mês em que a primeira mensalidade ainda não venceu', () => {
  assert.deepEqual(primeirosSorteiosPossiveis('2027-01-28', 2), ['2027-02-10', '2027-03-10'])
  assert.equal(primeirosSorteiosPossiveis('2027-02-05')[0], '2027-02-10')
  assert.equal(primeirosSorteiosPossiveis('2027-02-06')[0], '2027-03-10')
})
