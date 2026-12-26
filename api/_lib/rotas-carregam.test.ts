import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const raiz = join(fileURLToPath(new URL('.', import.meta.url)), '../..')

/**
 * A Vercel roda as rotas como ESM no Node, que não completa a extensão do arquivo.
 * Sem ".js" no import relativo, a rota passa no build e responde 500 (ERR_MODULE_NOT_FOUND).
 */
test('todo import relativo alcançado pelas rotas da API termina em .js', () => {
  const pendentes = readdirSync(join(raiz, 'api'), { recursive: true, encoding: 'utf8' })
    .filter((nome) => nome.endsWith('.ts') && !nome.endsWith('.test.ts'))
    .map((nome) => join(raiz, 'api', nome))
  const vistos = new Set<string>()
  const errados: string[] = []

  while (pendentes.length > 0) {
    const arquivo = pendentes.pop() as string
    if (vistos.has(arquivo)) continue
    vistos.add(arquivo)
    for (const [, caminho] of readFileSync(arquivo, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]((?:\.{1,2}|@)\/[^'"]+)['"]/g)) {
      if (!caminho.startsWith('.') || !caminho.endsWith('.js')) {
        errados.push(`${relative(raiz, arquivo)}: ${caminho}`)
        continue
      }
      pendentes.push(resolve(dirname(arquivo), caminho.replace(/\.js$/, '.ts')))
    }
  }

  assert.ok(vistos.size > 10)
  assert.deepEqual(errados, [])
})
