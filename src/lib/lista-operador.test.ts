import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filtrarIntegrantes, rotuloMesDoCiclo, rotuloSituacao } from './lista-operador'

const grupo = 'grupo-1'
const linhas = [
  { grupo_id: grupo, status: 'ativo', mensalidade: 'em_dia', data_contemplacao: null, nome: 'Ana' },
  { grupo_id: grupo, status: 'inadimplente', mensalidade: 'em_atraso', data_contemplacao: null, nome: 'Bia' },
  { grupo_id: grupo, status: 'sorteado', mensalidade: 'em_dia', data_contemplacao: '2027-04-10', nome: 'Cia' },
  { grupo_id: grupo, status: 'cancelado', mensalidade: 'em_atraso', data_contemplacao: null, nome: 'Dora' },
  { grupo_id: grupo, status: 'aguardando_grupo', mensalidade: 'aguardando_primeira', data_contemplacao: null, nome: 'Eva' },
  { grupo_id: grupo, status: 'ativo', mensalidade: 'aguardando_primeira', data_contemplacao: null, nome: 'Flora' },
  { grupo_id: 'outro', status: 'ativo', mensalidade: 'em_dia', data_contemplacao: null, nome: 'Ana' },
] as const

test('filtros da tela de integrantes', () => {
  const nomes = (...args: [Parameters<typeof filtrarIntegrantes>[2], string]) => filtrarIntegrantes(linhas, grupo, ...args).map((l) => l.nome)
  assert.deepEqual(nomes('todas', ''), ['Ana', 'Bia', 'Cia', 'Dora', 'Eva', 'Flora'])
  assert.deepEqual(nomes('em_dia', ''), ['Ana', 'Cia'])
  assert.deepEqual(nomes('atraso', ''), ['Bia'])
  assert.deepEqual(nomes('sorteadas', ''), ['Cia'])
  assert.deepEqual(nomes('canceladas', 'do'), ['Dora'])
})

test('mês do ciclo e situação', () => {
  assert.equal(rotuloMesDoCiclo(0, null), 'Ciclo ainda não começou')
  assert.equal(rotuloMesDoCiclo(0, '2027-01-01'), 'Mês 1 de 12')
  assert.equal(rotuloMesDoCiclo(3, '2027-01-01'), 'Mês 4 de 12')
  assert.equal(rotuloMesDoCiclo(12, '2027-01-01'), 'Ciclo encerrado')
  assert.equal(rotuloSituacao('sorteado', 'em_atraso', true), 'Sorteada, em atraso')
  assert.equal(rotuloSituacao('aguardando_grupo', 'aguardando_primeira', false), 'Vaga reservada')
  assert.equal(rotuloSituacao('ativo', 'aguardando_primeira', false), 'Aguardando a 1ª mensalidade')
  assert.equal(rotuloSituacao('inadimplente', 'em_atraso', false), 'Em atraso')
})
