import assert from 'node:assert/strict'
import { test } from 'node:test'
import { datasDoCiclo } from './ciclo'
import { somarDias } from './datas'
import { vencimentoDoMes, mesesDoCiclo } from './mensalidades'
import { fimDoCiclo, fraseDoCredito, janelasDoCredito, situacaoDoCredito } from './regra-credito'

const pagas = (quantas: number) => Array.from({ length: quantas }, (_, i) => {
  const mes = String(i + 2).padStart(2, '0')
  return { status: 'pago', competencia: `2027-${mes}-01`, created_at: `2027-${mes}-05T10:00:00-03:00` }
})
const base = { dataSorteio: '2027-02-10', fimDoCiclo: '2028-01-31', pagamentos: pagas(1), usos: [] as { status: string; data_uso: string }[] }

test('um procedimento após o sorteio, em até 60 dias', () => {
  assert.deepEqual(situacaoDoCredito({ ...base, data: '2027-02-10' }), { fase: 'primeiro_procedimento', ate: '2027-04-11', faltam: 5 })
  assert.equal(situacaoDoCredito({ ...base, data: '2027-04-11' }).fase, 'primeiro_procedimento')
  assert.equal(situacaoDoCredito({ ...base, data: '2027-04-12' }).fase, 'aguardando_sexta')
  assert.equal(situacaoDoCredito({ ...base, usos: [{ status: 'ativo', data_uso: '2027-02-20' }], data: '2027-02-21' }).fase, 'aguardando_sexta')
  assert.equal(situacaoDoCredito({ ...base, usos: [{ status: 'estornado', data_uso: '2027-02-20' }], data: '2027-02-21' }).fase, 'primeiro_procedimento')
})

test('o restante abre no dia da 6ª mensalidade paga e vale 60 dias', () => {
  const seis = { ...base, pagamentos: pagas(6), usos: [{ status: 'ativo', data_uso: '2027-02-20' }] }
  assert.equal(situacaoDoCredito({ ...seis, data: '2027-07-04' }).fase, 'aguardando_sexta')
  assert.deepEqual(situacaoDoCredito({ ...seis, data: '2027-07-05' }), { fase: 'restante', ate: '2027-09-03', faltam: 0 })
  assert.equal(situacaoDoCredito({ ...seis, data: '2027-09-04' }).fase, 'vencido')
})

test('sorteada depois da 6ª mensalidade tem tudo liberado, até o fim do mês 12', () => {
  const tarde = { ...base, dataSorteio: '2027-12-10', pagamentos: pagas(11) }
  assert.deepEqual(situacaoDoCredito({ ...tarde, data: '2027-12-10' }), { fase: 'restante', ate: '2028-01-31', faltam: 0 })
  assert.equal(situacaoDoCredito({ ...tarde, data: '2028-02-01' }).fase, 'vencido')
})

test('o fim do ciclo vem do mês 12 do calendário, ou da conta quando ele falta', () => {
  assert.equal(fimDoCiclo([{ mes: 12, data_prevista: '2028-01-10' }], { data: '2027-02-10', mes: 1 }), '2028-01-31')
  assert.equal(fimDoCiclo([], { data: '2027-06-10', mes: 5 }), '2028-01-31')
})

test('a frase da integrante diz o que pode, até quando e o que falta', () => {
  assert.equal(fraseDoCredito({ fase: 'primeiro_procedimento', ate: '2027-04-11', faltam: 5 }), 'Um procedimento já pode ser marcado, até 11/04/2027. O restante abre com a 6ª mensalidade paga.')
  assert.equal(fraseDoCredito({ fase: 'aguardando_sexta', ate: null, faltam: 1 }), 'O restante abre com a 6ª mensalidade paga. Falta 1 mensalidade.')
  assert.equal(fraseDoCredito({ fase: 'aguardando_sexta', ate: null, faltam: 4 }), 'O restante abre com a 6ª mensalidade paga. Faltam 4 mensalidades.')
  assert.equal(fraseDoCredito({ fase: 'restante', ate: '2027-09-03', faltam: 0 }), 'Todo o saldo está liberado, até 03/09/2027.')
  assert.equal(fraseDoCredito({ fase: 'vencido', ate: '2028-01-31', faltam: 0 }), 'O prazo do crédito terminou em 31/01/2028.')
})

test('as janelas mostradas na página são as da regra, em todos os meses de sorteio e em todos os dias do ciclo', () => {
  const inicio = '2027-02-10'
  const { fimDoCredito } = datasDoCiclo(inicio)
  const vencimentos = mesesDoCiclo(inicio).map(vencimentoDoMes)
  for (let mes = 1; mes <= 11; mes += 1) {
    const dataSorteio = somarDias(vencimentos[mes - 1], 5)
    const janelas = janelasDoCredito(inicio, mes)
    for (let data = dataSorteio; data <= fimDoCredito; data = somarDias(data, 1)) {
      const { fase } = situacaoDoCredito({
        dataSorteio,
        fimDoCiclo: fimDoCredito,
        pagamentos: vencimentos.filter((dia) => dia <= data).map((dia) => ({ status: 'pago', competencia: dia, created_at: `${dia}T10:00:00-03:00` })),
        usos: [],
        data,
      })
      const janela = janelas.find(({ de, ate }) => data >= de && data <= ate)
      assert.equal(janela?.parte ?? null, fase === 'primeiro_procedimento' || fase === 'restante' ? fase : null, `sorteio no mês ${mes}, dia ${data}`)
    }
  }
})
