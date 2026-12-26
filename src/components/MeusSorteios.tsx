import { formatarData } from '@/lib/format'
import { mesPorExtenso, numeroDaVaga } from '@/lib/operador-resumo'

export interface MesDoCalendario {
  mes: number
  data: string | null
  estado: 'feito' | 'proximo' | 'previsto' | 'sem_sorteio'
  sorteadas: number
  concorrem: number | null
  cotas_sorteadas: number[] | null
}

export interface CalendarioDaCliente {
  ok: boolean
  tamanho: number
  meses: MesDoCalendario[]
}

function descricao(m: MesDoCalendario): string {
  if (m.estado === 'sem_sorteio') return 'Última mensalidade, sem sorteio.'
  if (m.estado === 'feito') return `Números sorteados: ${(m.cotas_sorteadas ?? []).map(numeroDaVaga).join(', ') || '—'}.`
  return m.sorteadas === 1 ? '1 pessoa será sorteada.' : `${m.sorteadas} pessoas serão sorteadas.`
}

/** Só mostra quantidades e números. Nunca nome nem situação de outra pessoa. */
export function MeusSorteios({ calendario, meuNumero }: { calendario: CalendarioDaCliente; meuNumero: number | null }) {
  return (
    <ol className="border-b border-[#D9CCC5]">
      {calendario.meses.map((m) => (
        <li key={m.mes} className="border-t border-[#D9CCC5] py-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="text-[17px] font-medium first-letter:uppercase">{m.data ? mesPorExtenso(m.data) : `Mês ${m.mes}`}</p>
            {m.estado !== 'sem_sorteio' && m.data && <p className="text-[15px] tabular-nums text-[#6B5560]">{formatarData(m.data)}</p>}
          </div>
          <p className="mt-0.5 text-[16px] leading-relaxed text-[#6B5560]">
            {descricao(m)}
            {m.estado === 'proximo' && <strong className="font-medium text-[#A52751]"> É o próximo sorteio.</strong>}
            {meuNumero != null && (m.cotas_sorteadas ?? []).includes(meuNumero) && <strong className="font-medium text-[#A52751]"> Um deles é o seu.</strong>}
          </p>
        </li>
      ))}
    </ol>
  )
}
