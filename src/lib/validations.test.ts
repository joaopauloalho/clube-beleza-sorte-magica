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

test('quem erra o formulário lê o texto do site, e não o da biblioteca', () => {
  const whatsapp = 'Informe um WhatsApp com DDD. Exemplo: (43) 98888-7777'
  const lista = listaEsperaSchema.safeParse({ nome: 'A', whatsapp: '123', instagram: 'ana lima', autorizou: false })
  assert.deepEqual(errosPorCampo(lista.error!), {
    nome: 'Escreva seu nome, com pelo menos 3 letras',
    whatsapp,
    instagram: 'Confira o @ do Instagram ou deixe em branco',
    autorizou: 'Marque a autorização: é por WhatsApp que a clínica avisa a abertura das vagas',
  })
  const adesao = adesaoSchema.safeParse({ plano: 'essencial', nome: 'A', email: 'ana', senha: '123', cpf: '', whatsapp: '', aceitouRegulamento: false, optInWhatsapp: false })
  assert.deepEqual(errosPorCampo(adesao.error!), {
    plano: 'Selecione um plano',
    nome: 'Nome deve ter pelo menos 3 caracteres',
    email: 'E-mail inválido',
    senha: 'A senha precisa ter pelo menos 8 caracteres',
    cpf: 'CPF inválido',
    whatsapp,
    aceitouRegulamento: 'É preciso aceitar o regulamento.',
  })
  const comprida = adesaoSchema.safeParse({ plano: 'suprema', nome: 'a'.repeat(121), email: `${'a'.repeat(149)}@example.com`, senha: 'a'.repeat(73), cpf: '529.982.247-25', whatsapp: '43988887777', aceitouRegulamento: true, optInWhatsapp: false })
  assert.deepEqual(errosPorCampo(comprida.error!), {
    nome: 'Use até 120 letras no nome',
    email: 'Use até 160 caracteres no e-mail',
    senha: 'Use até 72 caracteres na senha',
  })
})
