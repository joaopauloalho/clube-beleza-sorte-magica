import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adesaoSchema, cpfValido, errosPorCampo, listaEsperaSchema, maskCPF, maskWhatsApp, normalizarWhatsapp } from './validations'

test('CPF e WhatsApp', () => {
  assert.equal(cpfValido('529.982.247-25'), true)
  assert.equal(cpfValido('123.456.789-01'), false)
  assert.equal(cpfValido('111.111.111-11'), false)
  assert.equal(maskCPF('52998224725'), '529.982.247-25')
  assert.equal(normalizarWhatsapp('+55 (11) 98888-7777'), '11988887777')
  assert.equal(maskWhatsApp('11988887777'), '(11) 98888-7777')
})

test('a lista de espera pede a autorização de contato e aceita ficar sem o Instagram', () => {
  const base = { nome: 'Ana Lima', whatsapp: '(43) 98888-7777', instagram: '', autorizou: true }
  assert.equal(listaEsperaSchema.safeParse(base).success, true)
  assert.equal(listaEsperaSchema.safeParse({ ...base, instagram: '@ana.lima' }).success, true)
  assert.equal(listaEsperaSchema.safeParse({ ...base, instagram: 'ana lima' }).success, false)
  assert.equal(listaEsperaSchema.safeParse({ ...base, autorizou: false }).success, false)
  assert.equal(listaEsperaSchema.safeParse({ ...base, whatsapp: '4333334444' }).success, false)
})

test('adesão exige CPF válido, aceite do regulamento e um dos planos à venda', () => {
  const base = {
    plano: 'suprema',
    nome: 'Ana Lima',
    email: 'ana@example.com',
    senha: 'senha-forte',
    cpf: '529.982.247-25',
    whatsapp: '(11) 98888-7777',
    aceitouRegulamento: true,
    optInWhatsapp: false,
  }
  assert.equal(adesaoSchema.safeParse(base).success, true)
  assert.equal(adesaoSchema.safeParse({ ...base, cpf: '123.456.789-01' }).success, false)
  assert.equal(adesaoSchema.safeParse({ ...base, aceitouRegulamento: false }).success, false)
  assert.equal(adesaoSchema.safeParse({ ...base, plano: 'essencial' }).success, false)
})

test('cada campo com erro fica com a própria mensagem, uma só', () => {
  const lista = listaEsperaSchema.safeParse({ nome: 'A', whatsapp: '123', instagram: '', autorizou: false })
  assert.equal(lista.success, false)
  assert.deepEqual(Object.keys(errosPorCampo(lista.error!)), ['nome', 'whatsapp', 'autorizou'])
  const logada = adesaoSchema.omit({ email: true, senha: true }).safeParse({ plano: 'suprema', nome: 'Ana Teste', cpf: '', whatsapp: '43988887777', aceitouRegulamento: true, optInWhatsapp: false })
  assert.deepEqual(Object.keys(errosPorCampo(logada.error!)), ['cpf'])
})
