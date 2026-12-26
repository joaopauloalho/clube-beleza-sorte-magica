import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contarPorEtapa, filtrarContatos, FILTRO_VAZIO, montarContatos, rotuloEtapa, rotuloOrigem, type FichaDoContato } from './contatos'

const lead = (id: string, nome: string, whatsapp: string, created_at: string, status = 'lista_espera') => ({ id, nome, whatsapp, status, created_at })
const ficha = (lead_id: string, extra: Partial<FichaDoContato> = {}): FichaDoContato => ({
  lead_id, instagram: null, origem: 'site', etapa: 'na_lista', motivo_agora_nao: null, observacoes: null, ultimo_contato_em: null, ...extra,
})

const contatos = montarContatos({
  leads: [
    lead('antiga', 'Joana Antiga', '(43) 98888-0001', '2026-05-01T10:00:00Z', 'pendente'),
    lead('lista', 'Bia Souza', '43988880002', '2027-01-12T10:00:00Z'),
    lead('adesao', 'Beatriz Souza', '+55 43 98888-0002', '2027-01-25T10:00:00Z', 'adesao'),
    lead('conversa', 'Cátia Nunes', '43988880003', '2027-01-13T10:00:00Z'),
    lead('nao', 'Dora Lima', '43988880004', '2027-01-14T10:00:00Z'),
  ],
  fichas: [
    ficha('lista', { origem: 'sorteio-instagram', instagram: 'bia.souza', observacoes: 'Quer botox' }),
    ficha('conversa', { origem: 'anuncio', etapa: 'conversando', ultimo_contato_em: '2027-01-20' }),
    ficha('nao', { etapa: 'agora_nao', motivo_agora_nao: 'preco' }),
  ],
  whatsappsComVaga: ['43988880002'],
  leadsComAutorizacao: ['lista', 'conversa'],
})
const porId = Object.fromEntries(contatos.map((contato) => [contato.leadId, contato]))

test('quem entrou na lista e depois aderiu aparece uma vez só, já como "Assinou"', () => {
  assert.equal(contatos.length, 4)
  assert.equal(porId.adesao, undefined)
  assert.equal(porId.lista.etapa, 'assinou')
  assert.equal(porId.lista.temVaga, true)
  assert.equal(porId.lista.observacoes, 'Quer botox')
  assert.equal(porId.lista.entrouEm, '2027-01-12T10:00:00Z')
})

test('cadastro antigo entra sem origem e sem autorização registrada', () => {
  assert.equal(porId.antiga.origem, null)
  assert.equal(porId.antiga.autorizouWhatsapp, false)
  assert.equal(rotuloOrigem(porId.antiga.origem), 'Sem origem')
  assert.equal(porId.conversa.autorizouWhatsapp, true)
})

test('filtra por etapa, origem e busca com ou sem acento, @ e número', () => {
  const ids = (filtro: Partial<typeof FILTRO_VAZIO>) => filtrarContatos(contatos, { ...FILTRO_VAZIO, ...filtro }).map((contato) => contato.leadId)
  assert.deepEqual(ids({}), ['nao', 'conversa', 'lista', 'antiga'])
  assert.deepEqual(ids({ etapa: 'agora_nao' }), ['nao'])
  assert.deepEqual(ids({ origem: 'sorteio-instagram' }), ['lista'])
  assert.deepEqual(ids({ origem: 'sem_origem' }), ['antiga'])
  assert.deepEqual(ids({ busca: 'catia' }), ['conversa'])
  assert.deepEqual(ids({ busca: '@bia.s' }), ['lista'])
  assert.deepEqual(ids({ busca: '8888-0004' }), ['nao'])
  assert.deepEqual(ids({ etapa: 'conversando', origem: 'site' }), [])
})

test('conta por etapa e mostra o motivo do "agora não"', () => {
  assert.deepEqual(contarPorEtapa(contatos), { na_lista: 1, conversando: 1, assinou: 1, agora_nao: 1 })
  assert.equal(rotuloEtapa(porId.nao), 'Agora não: preço')
  assert.equal(rotuloEtapa(porId.conversa), 'Conversando')
})

test('quem pede para sair fica marcada para não receber mensagem', () => {
  const [contato] = montarContatos({
    leads: [lead('saiu', 'Eva Reis', '43988880009', '2027-01-15T10:00:00Z')],
    fichas: [ficha('saiu', { etapa: 'agora_nao', motivo_agora_nao: 'saiu' })],
    whatsappsComVaga: [],
    leadsComAutorizacao: ['saiu'],
  })
  assert.equal(contato.saiuDaLista, true)
  assert.equal(porId.nao.saiuDaLista, false)
})
