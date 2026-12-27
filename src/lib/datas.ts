/** Datas de calendário em texto AAAA-MM-DD, sem fuso. */

const DIA_EM_MS = 86_400_000

export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(agora)
}

function paraUtc(data: string): number {
  const [ano, mes, dia] = data.slice(0, 10).split('-').map(Number)
  return Date.UTC(ano, mes - 1, dia)
}

function deUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export function somarDias(data: string, dias: number): string {
  return deUtc(paraUtc(data) + dias * DIA_EM_MS)
}

/** Primeiro dia do mês, `meses` à frente. */
export function primeiroDiaDoMes(data: string, meses = 0): string {
  const [ano, mes] = data.slice(0, 10).split('-').map(Number)
  return deUtc(Date.UTC(ano, mes - 1 + meses, 1))
}

export function ultimoDiaDoMes(data: string, meses = 0): string {
  return somarDias(primeiroDiaDoMes(data, meses + 1), -1)
}

/** Mesmo dia, `meses` à frente. Se o mês não tem esse dia, fica no último, como no Postgres. */
export function somarMeses(data: string, meses: number): string {
  const mesmoDia = somarDias(primeiroDiaDoMes(data, meses), Number(data.slice(8, 10)) - 1)
  const ultimo = ultimoDiaDoMes(data, meses)
  return mesmoDia <= ultimo ? mesmoDia : ultimo
}

export function maisTarde(a: string, b: string): string {
  return a >= b ? a : b
}
