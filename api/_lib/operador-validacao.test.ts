import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  competenciaDoMes,
  dataIso,
  mensagemDoBanco,
  validarAcaoDoCalendario,
  validarCancelarReserva,
  validarCriarGrupo,
  validarEstorno,
  validarEstornoDeUso,
  validarExcluirGrupo,
  validarFicha,
  validarIniciarGrupo,
  validarLiberarCredito,
  validarPagamentoManual,
  validarPlanilha,
  validarUsoCredito,
} from './operador-validacao'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

test('competência vira o primeiro dia do mês', () => {
  assert.equal(competenciaDoMes('2027-03'), '2027-03-01')
  assert.equal(competenciaDoMes('2027-03-17'), '2027-03-01')
  assert.equal(competenciaDoMes('03/2027'), null)
  assert.equal(competenciaDoMes('2027-13'), null)
})

test('pagamento manual aceita dinheiro e exige explicação para "outro"', () => {
  const ok = validarPagamentoManual({ membroId: ID, competencia: '2027-03', valorCentavos: 7500, forma: 'dinheiro' })
  assert.ok(ok.ok)
  const semObs = validarPagamentoManual({ membroId: ID, competencia: '2027-03', valorCentavos: 7500, forma: 'outro' })
  assert.equal(semObs.ok, false)
  const comObs = validarPagamentoManual({ membroId: ID, competencia: '2027-03', valorCentavos: 7500, forma: 'outro', observacao: 'Troca por serviço' })
  assert.ok(comObs.ok)
})

test('pagamento manual recusa valor e forma inválidos', () => {
  assert.equal(validarPagamentoManual({ membroId: ID, competencia: '2027-03', valorCentavos: 0, forma: 'dinheiro' }).ok, false)
  assert.equal(validarPagamentoManual({ membroId: ID, competencia: '2027-03', valorCentavos: 75.5, forma: 'dinheiro' }).ok, false)
  assert.equal(validarPagamentoManual({ membroId: ID, competencia: '2027-03', valorCentavos: 7500, forma: 'fiado' }).ok, false)
  assert.equal(validarPagamentoManual({ membroId: 'x', competencia: '2027-03', valorCentavos: 7500, forma: 'dinheiro' }).ok, false)
  assert.equal(validarPagamentoManual(null).ok, false)
})

test('estorno exige motivo', () => {
  assert.equal(validarEstorno({ pagamentoId: ID, motivo: 'oi' }).ok, false)
  assert.ok(validarEstorno({ pagamentoId: ID, motivo: 'lancei na pessoa errada' }).ok)
})

test('ações do calendário', () => {
  assert.ok(validarAcaoDoCalendario({ acao: 'conferir', grupoId: ID }).ok)
  assert.equal(validarAcaoDoCalendario({ acao: 'gerar', grupoId: ID, primeiroSorteio: '2027-02-10' }).ok, false)
  assert.equal(validarAcaoDoCalendario({ acao: 'editar', grupoId: ID, mes: 6, quantidade: 6 }).ok, false)
  assert.ok(validarAcaoDoCalendario({ acao: 'editar', grupoId: ID, mes: 6, quantidade: 6, motivo: 'decidi fazer 6 em junho' }).ok)
  assert.equal(validarAcaoDoCalendario({ acao: 'editar', grupoId: ID, mes: 12, quantidade: 1, motivo: 'tentando o mês 12' }).ok, false)
  assert.equal(validarAcaoDoCalendario({ acao: 'apagar', grupoId: ID }).ok, false)
})

test('os códigos do banco viram frases', () => {
  assert.match(mensagemDoBanco('conferencia_pendente'), /conferência/)
  assert.match(mensagemDoBanco('ERROR: P0001: ja_pago_na_competencia'), /já está pago/)
  assert.match(mensagemDoBanco('saldo_insuficiente'), /negativo/)
  assert.match(mensagemDoBanco('grupo_com_integrantes'), /integrantes/)
  assert.match(mensagemDoBanco('credito_bloqueado_por_atraso'), /em dia/)
  assert.match(mensagemDoBanco('algo inesperado'), /Não foi possível/)
  assert.match(mensagemDoBanco(null), /Não foi possível/)
})

test('todo código de erro do banco tem uma frase própria', () => {
  const pasta = new URL('../../supabase/migrations/', import.meta.url)
  const codigos = new Set(readdirSync(pasta).flatMap((nome) =>
    [...readFileSync(new URL(nome, pasta), 'utf8').matchAll(/raise exception '([a-z0-9_]+)'/g)].map((achado) => achado[1])))
  // Da criação de grupo antiga, que não existe mais.
  codigos.delete('plano_inexistente')
  assert.ok(codigos.size > 40)
  for (const codigo of codigos) assert.doesNotMatch(mensagemDoBanco(codigo), /Não foi possível concluir/, codigo)
})

test('uso de crédito exige procedimento da lista, data real e valor inteiro', () => {
  assert.equal(dataIso('2027-02-31'), null)
  assert.equal(validarLiberarCredito({ creditoId: ID }).ok, true)
  assert.equal(validarLiberarCredito({ creditoId: 'x' }).ok, false)
  const ok = validarUsoCredito({ creditoId: ID, procedimentoId: 'peeling', valorCentavos: 19900, data: '2026-01-15', observacao: 'retoque' })
  assert.ok(ok.ok)
  assert.equal(validarUsoCredito({ creditoId: ID, procedimentoId: 'massagem', valorCentavos: 100, data: '2026-01-15' }).ok, false)
  assert.equal(validarUsoCredito({ creditoId: ID, procedimentoId: 'peeling', valorCentavos: 10.5, data: '2026-01-15' }).ok, false)
  assert.equal(validarUsoCredito({ creditoId: ID, procedimentoId: 'peeling', valorCentavos: 100, data: '2999-01-01' }).ok, false)
  assert.equal(validarEstornoDeUso({ usoId: ID, motivo: 'errei a pessoa' }).ok, true)
  assert.equal(validarEstornoDeUso({ usoId: ID, motivo: 'não' }).ok, false)
})

test('grupo e planilha', () => {
  assert.equal(validarCriarGrupo({ nome: 'A' }).ok, false)
  assert.ok(validarCriarGrupo({ nome: 'Grupo de fevereiro' }).ok)
  assert.equal(validarExcluirGrupo({ grupoId: ID, motivo: 'não' }).ok, false)
  assert.ok(validarExcluirGrupo({ grupoId: ID, motivo: 'criei sem querer' }).ok)
  assert.equal(validarPlanilha({ tipo: 'integrantes', filtro: 'em_dia', busca: 'ana' }).ok, false)
  assert.deepEqual(validarPlanilha({ tipo: 'contatos', etapa: 'conversando', origem: 'sorteio-instagram', busca: '  Lia  ' }), {
    ok: true, valor: { tipo: 'contatos', filtro: { etapa: 'conversando', origem: 'sorteio-instagram', busca: 'Lia' } },
  })
  assert.deepEqual(validarPlanilha({ tipo: 'contatos', etapa: 'qualquer', origem: 'toString' }), {
    ok: true, valor: { tipo: 'contatos', filtro: { etapa: 'todas', origem: 'todas', busca: '' } },
  })
  assert.deepEqual(validarPlanilha({ tipo: 'integrantes', grupoId: ID, filtro: 'sorteadas', busca: 'cia' }), {
    ok: true, valor: { tipo: 'integrantes', grupoId: ID, filtro: 'sorteadas', busca: 'cia' },
  })
})

test('iniciar o grupo só aceita o dia 10 de um mês em que a primeira mensalidade ainda não venceu', () => {
  const iniciar = (primeiroSorteio: unknown, hoje = '2027-01-28') => validarIniciarGrupo({ grupoId: ID, primeiroSorteio }, hoje).ok
  assert.equal(iniciar('2027-02-10'), true)
  assert.equal(iniciar('2027-02-10', '2027-02-06'), false)
  assert.equal(iniciar('2027-02-15'), false)
  assert.equal(iniciar('2027-01-10'), false)
  assert.equal(iniciar('amanhã'), false)
  assert.equal(validarCancelarReserva({ membroId: ID, motivo: 'Desistiu' }).ok, true)
  assert.equal(validarCancelarReserva({ membroId: ID, motivo: 'oi' }).ok, false)
})

test('a ficha da lista de espera confere etapa, motivo, @ e data', () => {
  const base = { leadId: ID, etapa: 'conversando', origem: 'site', instagram: '@Ana.Lima', observacoes: ' Quer botox ', ultimoContato: '2026-01-15' }
  assert.deepEqual(validarFicha({ ...base, motivo: 'preco' }), {
    ok: true,
    valor: { leadId: ID, etapa: 'conversando', motivo: null, observacoes: 'Quer botox', ultimoContato: '2026-01-15', instagram: 'ana.lima', origem: 'site' },
  })
  const limpa = validarFicha({ leadId: ID, etapa: 'agora_nao', motivo: 'saiu', origem: 'clinica' })
  assert.ok(limpa.ok && limpa.valor.motivo === 'saiu' && limpa.valor.instagram === null && limpa.valor.ultimoContato === null)
  for (const errada of [
    { leadId: 'x' }, { etapa: 'fechado' }, { etapa: 'agora_nao' }, { origem: 'panfleto' }, { instagram: 'ana lima' },
    { ultimoContato: '2999-01-01' }, { ultimoContato: '31/12/2026' }, { observacoes: 'x'.repeat(1001) },
  ]) assert.equal(validarFicha({ ...base, ...errada }).ok, false, JSON.stringify(errada).slice(0, 60))
})
