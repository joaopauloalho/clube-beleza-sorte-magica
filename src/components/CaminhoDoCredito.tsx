import { CalendarHeart, Gift, Ticket, Wallet } from 'lucide-react'
import { PASSOS } from '@/lib/copy'

const ICONES = [Ticket, Gift, CalendarHeart, Wallet] as const

/** O caminho da integrante, da vaga ao uso do crédito. */
export function CaminhoDoCredito() {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {PASSOS.map((passo, indice) => {
        const Icone = ICONES[indice]
        return (
          <li key={passo.titulo} className="flex gap-4 rounded-[28px] border border-[#E4D9D3] bg-white p-6 sm:block">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F2C9D6] text-[#6E1736]" aria-hidden="true">
              <Icone className="h-6 w-6" strokeWidth={1.5} />
            </span>
            <div className="min-w-0 sm:mt-6">
              <h3 className="text-[28px] leading-tight">{passo.titulo}</h3>
              <p className="mt-2 text-pretty text-[16px] leading-relaxed text-[#6B5560]">{passo.descricao}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
