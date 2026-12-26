import { useId, useState } from 'react'
import { estadoDoMes, MESES_DO_CICLO } from '@/lib/calendarioSorteio'
import { GROUP_SIZE } from '@/lib/plans'

const PASSO = 40
const COLUNAS = 10
const LINHAS = Math.ceil(GROUP_SIZE / COLUNAS)

const CORES = {
  espera: 'rgba(247, 242, 239, 0.38)',
  antes: '#E58DA8',
  mes: '#FFFFFF',
} as const

/** Em que ordem cada ponto é sorteado no desenho. Espalhada e fixa: 27 e 50 não têm divisor comum. */
const ORDEM = Array.from({ length: GROUP_SIZE }, (_, ponto) => {
  for (let i = 0; i < GROUP_SIZE; i += 1) if ((i * 27 + 7) % GROUP_SIZE === ponto) return i
  return ponto
})

const LEGENDA = [
  [CORES.mes, 'sorteadas no mês'],
  [CORES.antes, 'já sorteadas'],
  [CORES.espera, 'ainda concorrem'],
] as const

/** O grupo inteiro em pontos, mês a mês, com as quantidades do calendário publicado (calendarioSorteio.ts). */
export function GrupoVivo({ className = '' }: { className?: string }) {
  const [mes, setMes] = useState(1)
  const idMes = useId()
  const { antes, noMes, concorrem, chance } = estadoDoMes(mes)

  return (
    <article className={`flex flex-col justify-between gap-6 rounded-[28px] bg-[#2A1420] p-6 text-white md:p-8 ${className}`}>
      <div aria-hidden="true">
        <svg viewBox={`0 0 ${COLUNAS * PASSO} ${LINHAS * PASSO}`} className="block w-full">
          {ORDEM.map((ordem, ponto) => {
            const estado = ordem < antes ? 'antes' : ordem < antes + noMes ? 'mes' : 'espera'
            return (
              <circle
                key={ponto}
                className="hero-entra"
                cx={(ponto % COLUNAS) * PASSO + PASSO / 2}
                cy={Math.floor(ponto / COLUNAS) * PASSO + PASSO / 2}
                r={estado === 'mes' ? 14 : 9}
                fill={CORES[estado]}
                style={{ animationDelay: `${ponto * 14}ms`, transition: 'r 300ms ease-out, fill 300ms ease-out' }}
              />
            )
          })}
        </svg>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-[#C9B8C0]">
          {LEGENDA.map(([cor, texto]) => (
            <li key={texto} className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ background: cor }} />{texto}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <div aria-live="polite" className="min-h-[9.25rem] sm:min-h-[8rem]">
          {noMes === 0 ? (
            <>
              <h2 className="text-balance text-[clamp(30px,4vw,40px)] leading-[1.05]">No mês {mes}, o ciclo fecha.</h2>
              <p className="mt-3 text-[16px] leading-snug text-[#E9DDE2]">
                É a última mensalidade. Não há sorteio, porque todas as que estão em dia já foram sorteadas até o mês {mes - 1}.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-balance text-[clamp(30px,4vw,40px)] leading-[1.05]">
                No mês {mes}, {noMes} {noMes === 1 ? 'sorteada' : 'sorteadas'}.
              </h2>
              <p className="mt-3 text-[16px] leading-snug text-[#E9DDE2]">
                Com o grupo cheio, {antes > 0 ? 'ainda concorrem' : 'concorrem'} {concorrem} pessoas, e a chance de quem está em dia é de cerca de {Math.round(chance * 100)}%.
              </p>
            </>
          )}
        </div>
        <label htmlFor={idMes} className="mt-2 flex items-baseline justify-between gap-3 text-[15px] font-medium text-[#F7F2EF]">
          <span>Arraste para ver cada mês do grupo</span>
          <span aria-hidden="true" className="shrink-0 tabular-nums text-[#C9B8C0]">{mes} de {MESES_DO_CICLO}</span>
        </label>
        <input
          id={idMes}
          type="range"
          min={1}
          max={MESES_DO_CICLO}
          step={1}
          value={mes}
          onChange={(evento) => setMes(Number(evento.target.value))}
          aria-valuetext={`Mês ${mes} de ${MESES_DO_CICLO}`}
          className="mt-1 h-11 w-full cursor-pointer accent-[#E58DA8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        />
      </div>
    </article>
  )
}
