import { primeiroDiaDoMes, somarDias, somarMeses } from './datas.js'

/** Dias do mês combinados com o João. Mude só aqui. */
export const DIA_PAGAMENTO = 5
export const DIA_SORTEIO = 10

export function fraseDoCiclo(): string {
  return `Pagou no dia ${DIA_PAGAMENTO}, no dia ${DIA_SORTEIO} já pode ser sorteada.`
}

/** Próximos dias de sorteio em que a primeira mensalidade ainda não venceu. É o que o painel oferece para começar o grupo. */
export function primeirosSorteiosPossiveis(hoje: string, quantos = 4): string[] {
  const vence = somarDias(primeiroDiaDoMes(hoje), DIA_PAGAMENTO - 1)
  const pular = vence < hoje ? 1 : 0
  return Array.from({ length: quantos }, (_, i) => somarDias(primeiroDiaDoMes(hoje, i + pular), DIA_SORTEIO - 1))
}

/** As datas dos 12 meses, a partir do primeiro sorteio, e o último dia do crédito, 1 ano depois dele. */
export function datasDoCiclo(primeiroSorteio: string) {
  return {
    primeiraMensalidade: somarDias(primeiroDiaDoMes(primeiroSorteio), DIA_PAGAMENTO - 1),
    primeiroSorteio,
    ultimoSorteio: somarDias(primeiroDiaDoMes(primeiroSorteio, 10), DIA_SORTEIO - 1),
    ultimaMensalidade: somarDias(primeiroDiaDoMes(primeiroSorteio, 11), DIA_PAGAMENTO - 1),
    fimDoCredito: somarMeses(primeiroSorteio, 12),
  }
}
