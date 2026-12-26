import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { calendarioPadrao } from '../../src/lib/calendarioDoGrupo'
import { sortear } from '../../src/lib/sorteio'
import handler from '../operador/sorteio'
import { acasoSeguro } from './acaso'

const uuid = (numero: number) => `00000000-0000-4000-8000-${String(numero).padStart(12, '0')}`

afterEach(() => mock.restoreAll())

/** Só a rede é de mentira. A rota, a conferência de quem concorre e o sorteio são os de verdade. */
function responderComoOBanco(): void {
  const respostas: Record<string, unknown> = {
    '/auth/v1/user': { id: uuid(900), email: 'operador@exemplo.test' },
    '/rest/v1/user_roles': [{ role: 'operador' }],
    '/rest/v1/calendario_sorteio': calendarioPadrao(50).map((quantidade, indice) => ({ mes: indice + 1, quantidade })),
    '/rest/v1/sorteios': [],
    '/rest/v1/membros': Array.from({ length: 50 }, (_, indice) => (
      { id: uuid(indice + 1), cota: indice + 1, em_dia: true, status: 'ativo', data_contemplacao: null }
    )),
    '/rest/v1/rpc/aplicar_sorteio': { ok: true },
  }
  process.env.SUPABASE_URL = 'http://banco.exemplo.test'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'chave-de-teste'
  mock.method(globalThis, 'fetch', async (endereco: string | URL) => Response.json(respostas[new URL(endereco).pathname]))
}

async function sortearPelaRota(): Promise<{ status: number; cotas: number[] }> {
  const saida = { status: 0, cotas: [] as number[] }
  const res = {
    status: (codigo: number) => {
      saida.status = codigo
      return res
    },
    json: (corpo: { sorteados?: { cota: number }[] }) => {
      saida.cotas = (corpo.sorteados ?? []).map((item) => item.cota)
      return res
    },
  }
  const req = { method: 'POST', headers: { authorization: 'Bearer teste' }, body: { grupoId: uuid(1000), data: '2027-02-10' } }
  await handler(req as unknown as VercelRequest, res as unknown as VercelResponse)
  return saida
}

test('quem prevê o Math.random não prevê o sorteio', async () => {
  responderComoOBanco()
  mock.method(Math, 'random', () => 0)
  const { status, cotas } = await sortearPelaRota()
  assert.equal(status, 200)
  assert.equal(new Set(cotas).size, 5)
  // Com o acaso preso em 0, sairiam sempre as cinco primeiras, nesta ordem. Sem ele, é 1 chance em 254 milhões.
  assert.notDeepEqual(cotas, [1, 2, 3, 4, 5])
})

test('cada cota tem a mesma chance de sair', () => {
  const elegiveis = Array.from({ length: 50 }, (_, indice) => ({ membroId: uuid(indice + 1), cota: indice + 1 }))
  const vezes = new Map(elegiveis.map(({ cota }) => [cota, 0]))
  const acaso = () => {
    const valor = acasoSeguro()
    assert.ok(valor >= 0 && valor < 1, `fora do intervalo de 0 a 1: ${valor}`)
    return valor
  }
  for (let vez = 0; vez < 100_000; vez += 1) {
    const [{ cota }] = sortear(elegiveis, 1, acaso)
    vezes.set(cota, vezes.get(cota) + 1)
  }
  // São 2.000 vezes para cada uma, em média, com desvio de 44. Passar de 350 não acontece por azar.
  const foraDaMedia = [...vezes].filter(([, total]) => Math.abs(total - 2_000) > 350)
  assert.deepEqual(foraDaMedia, [])
})
