import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { PGlite } from '@electric-sql/pglite'
import { calendarioPadrao } from '../../src/lib/calendarioDoGrupo'
import { primeiroDiaDoMes, somarDias } from '../../src/lib/datas'
import { situacaoDaMensalidade, type PagamentoDoCiclo } from '../../src/lib/mensalidades'
import { chamar, como, criarBanco, criarConta, criarOperador, erroDe, linhas, pagar, usarRelogio, valor } from './banco'

const PRIMEIRO_SORTEIO = '2027-02-10'
let db: PGlite
let operador: string
let definirHoje: (data: string) => Promise<void>
const servico = <T>(acao: () => Promise<T>) => como(db, 'service_role', null, acao)

before(async () => {
  db = await criarBanco()
  operador = await criarOperador(db)
  definirHoje = await usarRelogio(db, '2027-01-28')
})
after(() => db.close())

/** Grupo com `tamanho` pessoas, planos alternados, já iniciado. Direto na tabela: a adesão tem teste próprio. */
async function grupoIniciado(tamanho: number): Promise<{ grupo: string; membros: string[] }> {
  await definirHoje('2027-01-28')
  const { grupo_id: grupo } = await servico(() => chamar(db, 'criar_grupo', { p_nome: `Grupo de ${tamanho}`, p_ator: operador }))
  const membros = (await linhas<{ id: string }>(db, `
    insert into public.membros (grupo_id, plano_id, cota, status)
    select $1, (select id from public.planos where ativo and slug = case when n % 2 = 0 then 'suprema' else 'radiante' end), n, 'aguardando_grupo'
    from generate_series(1, $2::int) n returning id`, [grupo, tamanho])).map((linha) => linha.id)
  await servico(() => chamar(db, 'iniciar_grupo', {
    p_grupo_id: grupo, p_calendario: calendarioPadrao(tamanho), p_primeiro_sorteio: PRIMEIRO_SORTEIO, p_ator: operador,
  }))
  return { grupo, membros }
}

const mesDoCiclo = (mes: number) => primeiroDiaDoMes(PRIMEIRO_SORTEIO, mes - 1)
const conferir = (grupo: string) => servico(() => chamar(db, 'confirmar_conferencia', { p_grupo_id: grupo, p_ator: operador }))

/** Sorteia como a API: pega quem está em dia e respeita a quantidade do calendário. No mês 11 saem todas. */
async function sortearMes(grupo: string, mes: number): Promise<number> {
  const elegiveis = await linhas<{ id: string }>(db, `select id from public.membros
    where grupo_id = $1 and em_dia and status = 'ativo' and data_contemplacao is null order by md5(id::text || $2)`, [grupo, String(mes)])
  const planejado = await valor<number>(db, 'select quantidade from public.calendario_sorteio where grupo_id = $1 and mes = $2', [grupo, mes])
  const escolhidas = elegiveis.slice(0, mes === 11 ? elegiveis.length : planejado).map((linha) => linha.id)
  await servico(() => chamar(db, 'aplicar_sorteio', {
    p_grupo_id: grupo, p_data: `${mesDoCiclo(mes).slice(0, 8)}10`, p_sorteados: escolhidas, p_ator: operador,
  }))
  return escolhidas.length
}

test('50 vagas com planos misturados: 5,5,4,5,4,5,4,5,4,5,4 e todas sorteadas até o mês 11', async () => {
  const { grupo, membros } = await grupoIniciado(50)
  const saidas: number[] = []
  for (let mes = 1; mes <= 12; mes += 1) {
    const comp = mesDoCiclo(mes)
    await definirHoje(somarDias(comp, 4))
    for (const membro of membros) await pagar(db, { membro, mes: comp, dia: somarDias(comp, 4), ator: operador })
    if (mes === 12) break
    await definirHoje(somarDias(comp, 9))
    assert.equal(await erroDe(() => sortearMes(grupo, mes)), 'conferencia_pendente')
    const conferencia = await conferir(grupo)
    assert.equal(conferencia.fora.length, 0)
    saidas.push(await sortearMes(grupo, mes))
  }
  assert.deepEqual(saidas, [5, 5, 4, 5, 4, 5, 4, 5, 4, 5, 4])

  assert.equal(await valor(db, `select count(*)::int from public.membros where grupo_id = $1 and status = 'sorteado' and em_dia`, [grupo]), 50)
  const creditos = await linhas(db, `select p.slug, c.valor_centavos, c.status, count(*)::int as pessoas
    from public.creditos c join public.membros m on m.id = c.membro_id join public.planos p on p.id = m.plano_id
    where m.grupo_id = $1 group by 1, 2, 3 order by 1`, [grupo])
  assert.deepEqual(creditos, [
    { slug: 'radiante', valor_centavos: 150000, status: 'liberado', pessoas: 25 },
    { slug: 'suprema', valor_centavos: 240000, status: 'liberado', pessoas: 25 },
  ])
  assert.equal(await erroDe(() => conferir(grupo)), 'ciclo_encerrado')
  assert.equal(await valor(db, `select max(data_sorteio)::text from public.sorteios where grupo_id = $1`, [grupo]), '2027-12-10')
  assert.equal(await valor(db, `select count(*)::int from public.auditoria where acao = 'sorteio_realizado' and entidade_id = $1 and ator = $2`, [grupo, operador]), 11)
})

test('grupo de 13 com atraso: quem deve fica fora, volta ao regularizar e sai até o mês 11', async () => {
  const { grupo, membros } = await grupoIniciado(13)
  const atrasada = membros[4]
  const saidas: number[] = []
  for (let mes = 1; mes <= 11; mes += 1) {
    const comp = mesDoCiclo(mes)
    await definirHoje(somarDias(comp, 4))
    // Uma deixa de pagar os meses 2 e 3 e acerta tudo no mês 4. No mês 1 só metade paga no prazo.
    for (const [indice, membro] of membros.entries()) {
      if (membro === atrasada && (mes === 2 || mes === 3)) continue
      if (mes === 1 && indice >= 1) continue
      await pagar(db, { membro, mes: comp, dia: somarDias(comp, 4), ator: operador })
    }
    if (mes === 2) for (const membro of membros.slice(1)) await pagar(db, { membro, mes: mesDoCiclo(1), dia: somarDias(comp, 4), ator: operador })
    if (mes === 4) for (const devido of [2, 3]) await pagar(db, { membro: atrasada, mes: mesDoCiclo(devido), dia: somarDias(comp, 4), ator: operador })

    await definirHoje(somarDias(comp, 9))
    const { fora } = await conferir(grupo)
    if (mes === 1) assert.equal(fora.length, 12)
    if (mes === 2 || mes === 3) {
      assert.deepEqual(fora, [5])
      const [linha] = await linhas(db, 'select status, em_dia from public.membros where id = $1', [atrasada])
      assert.deepEqual(linha, { status: 'inadimplente', em_dia: false })
    }
    if (mes === 4) assert.deepEqual(fora, [])
    saidas.push(await sortearMes(grupo, mes))
  }
  assert.equal(saidas[0], 1)
  assert.equal(saidas.reduce((soma, n) => soma + n, 0), 13)
  assert.equal(await valor(db, `select count(*)::int from public.membros where grupo_id = $1 and data_contemplacao is null`, [grupo]), 0)
  // O calendário guarda o que saiu de fato, então os meses passados sempre batem com os sorteios.
  const calendario = await linhas<{ quantidade: number }>(db, 'select quantidade from public.calendario_sorteio where grupo_id = $1 and mes <= 11 order by mes', [grupo])
  assert.deepEqual(calendario.map((linha) => linha.quantidade), saidas)
})

test('depois de um mês com menos sorteadas, ainda dá para redistribuir os meses que faltam', async () => {
  const { grupo, membros } = await grupoIniciado(24)
  await definirHoje('2027-02-05')
  await pagar(db, { membro: membros[0], mes: '2027-02-01', dia: '2027-02-05', ator: operador })
  await definirHoje('2027-02-10')
  await conferir(grupo)
  assert.equal(await sortearMes(grupo, 1), 1)
  const refeito = [1, 3, 2, 3, 2, 3, 2, 2, 2, 2, 2, 0]
  const salvo = await servico(() => chamar(db, 'salvar_calendario_sorteio', {
    p_grupo_id: grupo, p_calendario: refeito, p_primeiro_sorteio: null, p_motivo: 'Uma só pagou no mês 1', p_ator: operador,
  }))
  assert.equal(salvo.ok, true)
})

test('a conferência não roda antes do vencimento, e o sorteio não aceita data futura', async () => {
  const { grupo, membros } = await grupoIniciado(12)
  await definirHoje('2027-02-04')
  assert.equal(await erroDe(() => conferir(grupo)), 'conferencia_cedo')
  await definirHoje('2027-02-10')
  await pagar(db, { membro: membros[0], mes: '2027-02-01', dia: '2027-02-05', ator: operador })
  await conferir(grupo)
  assert.equal(
    await erroDe(() => servico(() => chamar(db, 'aplicar_sorteio', { p_grupo_id: grupo, p_data: '2027-02-11', p_sorteados: [membros[0]], p_ator: operador }))),
    'data_futura',
  )
  await sortearMes(grupo, 1)
  // Conferir o mês 2 logo depois do primeiro sorteio colocaria todo mundo em atraso.
  assert.equal(await erroDe(() => conferir(grupo)), 'conferencia_cedo')
})

test('quem paga só o mês antigo depois da conferência não entra no sorteio', async () => {
  const { grupo, membros } = await grupoIniciado(12)
  const [emDia, devedora, sorteadaAntes] = membros
  await definirHoje('2027-02-10')
  await pagar(db, { membro: sorteadaAntes, mes: '2027-02-01', dia: '2027-02-05', ator: operador })
  await conferir(grupo)
  await sortearMes(grupo, 1)

  await definirHoje('2027-03-05')
  for (const mes of ['2027-02-01', '2027-03-01']) await pagar(db, { membro: emDia, mes, dia: '2027-03-05', ator: operador })
  await conferir(grupo)
  // No próprio dia 5, março ainda não venceu. Sem conferir de novo, ela concorreria devendo março.
  await pagar(db, { membro: devedora, mes: '2027-02-01', dia: '2027-03-05', ator: operador })

  await definirHoje('2027-03-10')
  assert.equal(await erroDe(() => sortearMes(grupo, 2)), 'elegibilidade_mudou')
  assert.deepEqual((await conferir(grupo)).elegiveis, [1])
  assert.equal(await sortearMes(grupo, 2), 1)
  assert.equal(await valor(db, 'select data_contemplacao from public.membros where id = $1', [devedora]), null)
})

test('a data do sorteio não pode ser de antes da mensalidade do mês', async () => {
  const { grupo, membros } = await grupoIniciado(12)
  await definirHoje('2027-02-10')
  await pagar(db, { membro: membros[0], mes: '2027-02-01', dia: '2027-02-05', ator: operador })
  await conferir(grupo)
  const sortearEm = (data: string) => erroDe(() => servico(() => chamar(db, 'aplicar_sorteio', {
    p_grupo_id: grupo, p_data: data, p_sorteados: [membros[0]], p_ator: operador,
  })))
  // O prazo do crédito conta dessa data: um ano digitado errado daria um crédito já vencido.
  assert.equal(await sortearEm('2026-02-10'), 'data_antes_do_vencimento')
  assert.equal(await sortearEm('2027-02-04'), 'data_antes_do_vencimento')
  assert.equal(await sortearEm('2027-02-05'), 'sem_erro')
})

test('pagamento fora do ciclo, repetido ou com o mês antigo ainda em aberto', async () => {
  const { membros } = await grupoIniciado(12)
  const membro = membros[3]
  const tentar = (mes: string) => pagar(db, { membro, mes, dia: '2027-02-05', ator: operador })
  await definirHoje('2027-04-20')
  assert.equal(await erroDe(() => tentar('2027-01-15')), 'competencia_fora_do_ciclo')
  assert.equal(await erroDe(() => tentar('2028-02-01')), 'competencia_fora_do_ciclo')
  assert.equal((await tentar('2027-04-01')).em_dia, false)
  assert.equal(await erroDe(() => tentar('2027-04-30')), 'ja_pago_na_competencia')
  assert.equal((await tentar('2027-02-01')).em_dia, false)
  const marco = await tentar('2027-03-01')
  assert.equal(marco.em_dia, true)

  const estorno = await servico(() => chamar(db, 'reverter_pagamento_manual', { p_pagamento_id: marco.pagamento_id, p_motivo: 'Lançado errado', p_ator: operador }))
  assert.equal(estorno.em_dia, false)
  assert.equal(await valor(db, 'select status from public.membros where id = $1', [membro]), 'inadimplente')
})

test('estornar um mês que ainda não venceu não tira ninguém do "em dia"', async () => {
  const { membros } = await grupoIniciado(12)
  await definirHoje('2027-02-06')
  await pagar(db, { membro: membros[0], mes: '2027-02-01', dia: '2027-02-05', ator: operador })
  const adiantado = await pagar(db, { membro: membros[0], mes: '2027-03-01', dia: '2027-02-06', ator: operador })
  const estorno = await servico(() => chamar(db, 'reverter_pagamento_manual', { p_pagamento_id: adiantado.pagamento_id, p_motivo: 'Pagou adiantado sem querer', p_ator: operador }))
  assert.equal(estorno.em_dia, true)
})

test('"em dia" no banco e na tela dão a mesma resposta em 400 dias', async () => {
  const { grupo, membros } = await grupoIniciado(12)
  const padroes: number[][] = [
    [], [1], [1, 2, 3], [2], [1, 2, 4], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [1, 3, 5], [12], [1, 2, 3, 4, 5, 6],
  ]
  for (const [indice, meses] of padroes.entries()) {
    const membro = membros[indice]
    for (const mes of meses) {
      // Metade entra pelo webhook, que grava a competência no dia do pagamento.
      const dia = indice % 2 ? mesDoCiclo(mes) : somarDias(mesDoCiclo(mes), 7)
      await db.query(`insert into public.pagamentos (membro_id, grupo_id, competencia, status, created_at) values ($1, $2, $3, 'pago', $4)`,
        [membro, grupo, dia, `${dia}T15:00:00-03:00`])
    }
    await db.query(`insert into public.pagamentos (membro_id, grupo_id, competencia, status) values ($1, $2, '2027-05-01', 'estornado')`, [membro, grupo])
    const pagamentos = await linhas<PagamentoDoCiclo>(db, 'select status, competencia::text, created_at::text from public.pagamentos where membro_id = $1', [membro])
    const noBanco = await linhas<{ dia: string; em_dia: boolean }>(db, `select d::date::text as dia, public.mensalidades_em_dia($1, d::date) as em_dia
      from generate_series('2027-01-20'::date, '2028-02-23'::date, interval '1 day') d`, [membro])
    assert.equal(noBanco.length, 400)
    for (const { dia, em_dia } of noBanco) {
      const naTela = situacaoDaMensalidade({ pagamentos, primeiroSorteio: PRIMEIRO_SORTEIO, hoje: dia })
      assert.equal(naTela === 'em_dia', em_dia, `meses ${meses.join(',')} em ${dia}`)
    }
  }
})

test('a integrante vê o calendário do próprio grupo e mais nada', async () => {
  const { grupo, membros } = await grupoIniciado(14)
  const uid = await criarConta(db, 'integrante@exemplo.test')
  await db.query('update public.membros set user_id = $1 where id = $2', [uid, membros[0]])
  const visto = await como(db, 'authenticated', uid, () => chamar(db, 'meu_calendario'))
  assert.equal(visto.tamanho, 14)
  assert.deepEqual(visto.meses.map((m: { sorteadas: number }) => m.sorteadas), calendarioPadrao(14))
  assert.equal(visto.meses[0].data, PRIMEIRO_SORTEIO)
  const vistos = await como(db, 'authenticated', uid, () => linhas(db, 'select id from public.membros'))
  assert.deepEqual(vistos, [{ id: membros[0] }])
  assert.deepEqual(await como(db, 'authenticated', uid, () => linhas(db, 'select id from public.grupos')), [{ id: grupo }])
})
