import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { PGlite } from '@electric-sql/pglite'
import { calendarioPadrao } from '../../src/lib/calendarioDoGrupo'
import { primeiroDiaDoMes, somarDias } from '../../src/lib/datas'
import { GRUPOS_PROCEDIMENTOS } from '../../src/lib/procedimentos'
import { fimDoCredito, situacaoDoCredito } from '../../src/lib/regra-credito'
import { chamar, como, criarBanco, criarOperador, erroDe, linhas, usarRelogio, valor } from './banco'

const PRIMEIRO_SORTEIO = '2027-02-10'
let db: PGlite
let operador: string
let definirHoje: (data: string) => Promise<void>
let grupo: string
let cota = 0
const servico = <T>(acao: () => Promise<T>) => como(db, 'service_role', null, acao)
const mesDoCiclo = (mes: number) => primeiroDiaDoMes(PRIMEIRO_SORTEIO, mes - 1)
const diaDoSorteio = (mes: number) => somarDias(mesDoCiclo(mes), 9)

before(async () => {
  db = await criarBanco()
  operador = await criarOperador(db)
  definirHoje = await usarRelogio(db, '2027-01-28')
  grupo = (await servico(() => chamar(db, 'criar_grupo', { p_nome: 'Grupo do crédito', p_ator: operador }))).grupo_id
  await db.query(`insert into public.membros (grupo_id, status) select $1, 'aguardando_grupo' from generate_series(1, 12)`, [grupo])
  await servico(() => chamar(db, 'iniciar_grupo', { p_grupo_id: grupo, p_calendario: calendarioPadrao(12), p_primeiro_sorteio: PRIMEIRO_SORTEIO, p_ator: operador }))
  for (let mes = 1; mes <= 11; mes += 1) {
    await db.query(`insert into public.sorteios (grupo_id, mes, data_sorteio, elegiveis, sorteados) values ($1, $2, $3, '[]', '[]')`, [grupo, mes, diaDoSorteio(mes)])
  }
})
after(() => db.close())

/** Integrante sorteada no mês dado, com as mensalidades pagas nos dias dados (uma por mês, a partir do mês 1). */
async function sorteada(input: { plano?: 'radiante' | 'suprema'; mesDoSorteio: number; pagas: string[] }) {
  cota += 1
  const plano = input.plano ?? 'suprema'
  const membro = await valor<string>(db, `insert into public.membros (grupo_id, plano_id, cota, status, em_dia, data_contemplacao)
    select $1, id, $2, 'sorteado', true, $3::date from public.planos where ativo and slug = $4 returning id`,
    [grupo, 100 + cota, diaDoSorteio(input.mesDoSorteio), plano])
  for (const [indice, dia] of input.pagas.entries()) {
    await db.query(`insert into public.pagamentos (membro_id, grupo_id, competencia, status, created_at) values ($1, $2, $3, 'pago', $4)`,
      [membro, grupo, mesDoCiclo(indice + 1), `${dia}T10:00:00-03:00`])
  }
  const credito = await valor<string>(db, `insert into public.creditos (membro_id, sorteio_id, valor_centavos, chance_real, mes, status)
    select $1, s.id, $2, 0.1, s.mes, 'liberado' from public.sorteios s where s.grupo_id = $3 and s.mes = $4 returning id`,
    [membro, plano === 'suprema' ? 240000 : 150000, grupo, input.mesDoSorteio])
  return { membro, credito }
}

const noDia5 = (quantas: number) => Array.from({ length: quantas }, (_, i) => somarDias(mesDoCiclo(i + 1), 4))

function usar(credito: string, extra: Record<string, unknown> = {}) {
  return servico(() => chamar(db, 'registrar_uso_credito', {
    p_credito_id: credito, p_procedimento_id: 'peeling', p_procedimento_nome: 'Peeling', p_valor_centavos: 19900,
    p_data: '2027-02-20', p_observacao: null, p_usado_por: null, p_ator: operador, ...extra,
  }))
}

test('banco e tela dão a mesma fase e o mesmo prazo, dia a dia, em qualquer mês de sorteio', async () => {
  const calendario = await linhas<{ mes: number; data_prevista: string }>(db, 'select mes, data_prevista::text from public.calendario_sorteio where grupo_id = $1', [grupo])
  let comparados = 0
  const fases = new Set<string>()
  for (let mes = 1; mes <= 11; mes += 1) {
    const { credito } = await sorteada({ mesDoSorteio: mes, pagas: noDia5(1) })
    const fim = fimDoCredito(calendario, { data: diaDoSorteio(mes), mes })
    assert.equal(fim, '2028-02-10')
    const noBanco = await linhas<{ dia: string; situacao: unknown }>(db, `select d::date::text as dia, public.fase_do_credito($1, d::date) as situacao
      from generate_series('2027-02-01'::date, '2028-02-15'::date, interval '1 day') d`, [credito])
    for (const { dia, situacao } of noBanco) {
      const naTela = situacaoDoCredito({ dataSorteio: diaDoSorteio(mes), fimDoCredito: fim, data: dia })
      assert.deepEqual(situacao, naTela, `mês ${mes}, em ${dia}`)
      fases.add(naTela.fase)
      comparados += 1
    }
  }
  assert.equal(comparados, 11 * 380)
  assert.deepEqual([...fases].sort(), ['antes_do_sorteio', 'liberado', 'vencido'])
})

test('sorteada no mês 1, usa o crédito inteiro no dia do sorteio, com uma mensalidade paga', async () => {
  const { credito } = await sorteada({ mesDoSorteio: 1, pagas: noDia5(1) })
  await definirHoje('2027-02-10')
  assert.equal(await erroDe(() => usar(credito, { p_data: '2027-02-09' })), 'uso_antes_do_sorteio')
  assert.equal((await usar(credito, { p_data: '2027-02-10' })).saldo_centavos, 220100)
  assert.equal(await erroDe(() => usar(credito, { p_data: '2027-02-10', p_valor_centavos: 220101 })), 'saldo_insuficiente')
  assert.equal((await usar(credito, { p_data: '2027-02-10', p_valor_centavos: 220100 })).saldo_centavos, 0)
})

test('o crédito pode ficar guardado até 1 ano depois do primeiro sorteio', async () => {
  const { credito } = await sorteada({ mesDoSorteio: 1, pagas: noDia5(12) })
  await definirHoje('2028-02-11')
  assert.equal((await usar(credito, { p_data: '2028-02-10' })).ok, true)
  assert.equal(await erroDe(() => usar(credito, { p_data: '2028-02-11' })), 'prazo_do_credito_vencido')
})

test('em atraso, o crédito fica bloqueado até regularizar', async () => {
  const { credito, membro } = await sorteada({ mesDoSorteio: 1, pagas: noDia5(1) })
  await definirHoje('2027-03-20')
  assert.equal(await erroDe(() => usar(credito, { p_data: '2027-03-20' })), 'credito_bloqueado_por_atraso')
  await db.query(`insert into public.pagamentos (membro_id, grupo_id, competencia, status, created_at) values ($1, $2, '2027-03-01', 'pago', '2027-03-20T10:00:00-03:00')`, [membro, grupo])
  assert.equal((await usar(credito, { p_data: '2027-03-20' })).ok, true)
})

test('no Radiante o crédito é só da titular; no Suprema pode ser dividido', async () => {
  await definirHoje('2027-02-20')
  const radiante = await sorteada({ plano: 'radiante', mesDoSorteio: 1, pagas: noDia5(1) })
  assert.equal(await erroDe(() => usar(radiante.credito, { p_usado_por: 'Mãe' })), 'uso_individual')
  assert.equal((await usar(radiante.credito)).saldo_centavos, 130100)
  const suprema = await sorteada({ plano: 'suprema', mesDoSorteio: 1, pagas: noDia5(1) })
  assert.equal((await usar(suprema.credito, { p_usado_por: 'Mãe' })).ok, true)
})

test('os procedimentos aceitos pelo banco são os da tabela do site', async () => {
  await definirHoje('2027-07-10')
  const { credito } = await sorteada({ mesDoSorteio: 6, pagas: noDia5(6) })
  for (const item of GRUPOS_PROCEDIMENTOS.flatMap((grupo) => grupo.itens)) {
    const feito = await usar(credito, { p_procedimento_id: item.id, p_procedimento_nome: item.nome, p_valor_centavos: 100, p_data: '2027-07-10' })
    assert.equal(feito.ok, true, item.id)
  }
  assert.equal(await erroDe(() => usar(credito, { p_procedimento_id: 'laser', p_procedimento_nome: 'Laser', p_data: '2027-07-10' })), 'procedimento_invalido')
})
