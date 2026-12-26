import { useId, useState } from 'react'
import { ULTIMO_MES_COM_SORTEIO } from '@/lib/calendarioDoGrupo'
import { somarDias, ultimoDiaDoMes } from '@/lib/datas'
import { CYCLE_MONTHS } from '@/lib/plans'
import { janelasDoCredito, MENSALIDADES_PARA_O_RESTANTE, PRAZO_DO_CREDITO_EM_DIAS } from '@/lib/regra-credito'

/** Um ciclo qualquer, só para fazer a conta. Na tela aparecem os números dos meses, nunca as datas. */
const INICIO_DO_EXEMPLO = '2027-02-10'

const COR = { primeiro_procedimento: '#A52751', restante: '#2A1420' } as const

/** Posição da data dentro do ciclo, em meses: 0 é o começo do mês 1 e 12 é o fim do mês 12. */
function posicao(data: string): number {
  const [ano, mes, dia] = data.split('-').map(Number)
  const [ano0, mes0] = INICIO_DO_EXEMPLO.split('-').map(Number)
  return (ano - ano0) * 12 + (mes - mes0) + (dia - 1) / Number(ultimoDiaDoMes(data).slice(8))
}

function mesDe(data: string): number {
  return Math.floor(posicao(data)) + 1
}

function fraseDoExemplo(mes: number): string {
  const janelas = janelasDoCredito(INICIO_DO_EXEMPLO, mes)
  const fim = mesDe(janelas[janelas.length - 1].ate)
  const ate = fim === CYCLE_MONTHS ? `até o fim do mês ${CYCLE_MONTHS}` : `até o mês ${fim}`
  if (janelas.length === 1) return `O crédito inteiro abre no dia do sorteio, porque a ${MENSALIDADES_PARA_O_RESTANTE}ª mensalidade já está paga, e vale ${ate}.`
  return `Você faz um procedimento até o mês ${mesDe(janelas[0].ate)}. O restante abre no mês ${mesDe(janelas[1].de)}, com a ${MENSALIDADES_PARA_O_RESTANTE}ª mensalidade paga, e vale ${ate}.`
}

/** Os 12 meses em linha, com os períodos em que o crédito pode ser usado conforme o mês do sorteio. */
export function CaminhoDoCredito({ className = '' }: { className?: string }) {
  const [mes, setMes] = useState(2)
  const id = useId()
  const janelas = janelasDoCredito(INICIO_DO_EXEMPLO, mes)
  const parteUnica = janelas.length === 1

  return (
    <div className={`rounded-[28px] border border-[#E4D9D3] bg-white p-6 md:p-8 ${className}`}>
      <label htmlFor={id} className="block font-display text-[26px] leading-tight md:text-[30px]">Se você for sorteada no mês {mes}</label>
      <input
        id={id}
        type="range"
        min={1}
        max={ULTIMO_MES_COM_SORTEIO}
        step={1}
        value={mes}
        onChange={(evento) => setMes(Number(evento.target.value))}
        aria-valuetext={`Mês ${mes}`}
        className="mt-2 h-11 w-full cursor-pointer accent-[#A52751] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736]"
      />

      <div aria-hidden="true" className="mt-4">
        <div className="relative h-9 overflow-hidden rounded-xl bg-[#F7F2EF]">
          {janelas.map((janela) => (
            <span
              key={janela.parte}
              className="absolute inset-y-0 rounded-lg transition-[left,width] duration-300 ease-out"
              style={{
                left: `${(posicao(janela.de) / CYCLE_MONTHS) * 100}%`,
                width: `${((posicao(somarDias(janela.ate, 1)) - posicao(janela.de)) / CYCLE_MONTHS) * 100}%`,
                background: COR[janela.parte],
              }}
            />
          ))}
        </div>
        <ol className="mt-1 grid grid-cols-12 text-center text-[14px] tabular-nums text-[#6B5560]">
          {Array.from({ length: CYCLE_MONTHS }, (_, i) => (
            <li key={i} className={i + 1 === mes ? 'font-semibold text-[#A52751]' : ''}>{i + 1}</li>
          ))}
        </ol>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-[#6B5560]">
          {!parteUnica && (
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-[4px]" style={{ background: COR.primeiro_procedimento }} />um procedimento</li>
          )}
          <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-[4px]" style={{ background: COR.restante }} />{parteUnica ? 'crédito inteiro' : 'restante do crédito'}</li>
        </ul>
      </div>

      <p aria-live="polite" className="mt-5 min-h-[6.5rem] text-pretty text-[17px] leading-snug sm:min-h-[4.5rem]">{fraseDoExemplo(mes)}</p>
      <p className="mt-2 text-[15px] leading-snug text-[#6B5560]">
        Exemplo para quem paga em dia. Cada parte vale {PRAZO_DO_CREDITO_EM_DIAS} dias, dentro dos {CYCLE_MONTHS} meses do grupo.
      </p>
    </div>
  )
}
