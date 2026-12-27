import { ArrowDown, Gift, Users, Wallet, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { fraseAMais } from '@/lib/copy'
import { formatarReaisCurto } from '@/lib/format'
import type { PlanoPublico } from '@/lib/planos-publicos'
import { CYCLE_MONTHS } from '@/lib/plans'
import { ofertaDoPlano } from '@/lib/procedimentos'
import { divideCredito } from '@/lib/saldo-credito'

const TOM = {
  suprema: {
    cartao: 'bg-[#2A1420] text-white',
    mudo: 'text-[#C9B8C0]',
    recebe: 'text-[#F2C9D6]',
    bloco: 'bg-white/[0.08]',
  },
  radiante: {
    cartao: 'border border-[#E4D9D3] bg-white text-[#2A1420]',
    mudo: 'text-[#6B5560]',
    recebe: 'text-[#A52751]',
    bloco: 'bg-[#F7F2EF]',
  },
} as const

function Bloco({ icone: Icone, rotulo, titulo, className, children }: {
  icone: LucideIcon
  rotulo: string
  titulo: string
  className: string
  children?: ReactNode
}) {
  return (
    <div className={`flex gap-4 rounded-[20px] p-5 ${className}`}>
      <Icone className="mt-0.5 h-8 w-8 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <div className="min-w-0">
        <h4 className="text-[16px] leading-snug">{rotulo}</h4>
        <p className="mt-0.5 text-[22px] font-medium leading-tight tabular-nums">{titulo}</p>
        {children}
      </div>
    </div>
  )
}

interface Opcoes {
  /** Mostra o botão que leva para a adesão. */
  escolher?: boolean
  /** Id da tabela de preços, quando ela está na mesma página. */
  precosEm?: string
}

function CartaoPlano({ plano, escolher, precosEm }: { plano: PlanoPublico } & Opcoes) {
  const tom = TOM[plano.slug]
  const oferta = ofertaDoPlano(plano)

  return (
    <article aria-labelledby={`plano-${plano.slug}`} className={`min-w-0 rounded-[28px] p-5 sm:p-6 md:p-8 ${tom.cartao}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 id={`plano-${plano.slug}`} className="text-[40px] leading-none md:text-[48px]">{plano.nomeCurto}</h3>
        {plano.destaque && <span className="rounded-full bg-[#F2C9D6] px-3 py-1 text-[14px] font-medium text-[#6E1736]">Mais completo</span>}
      </div>

      <p className={`mt-6 text-[16px] ${tom.mudo}`}>Você paga</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[34px] font-medium leading-none tracking-tight tabular-nums">
        {formatarReaisCurto(plano.mensalidade)}
        <span className={`text-[17px] font-normal tracking-normal ${tom.mudo}`}>por mês × {CYCLE_MONTHS} meses</span>
      </p>

      <p className={`mt-6 text-[16px] ${tom.recebe}`}>Você recebe no ano</p>
      <p className="mt-1 text-[clamp(56px,17vw,76px)] font-medium leading-none tracking-tight tabular-nums">{formatarReaisCurto(oferta.recebe)}</p>
      <p className={`mt-2 text-[18px] ${tom.recebe}`}>em procedimentos</p>
      <p className="mt-4 inline-block rounded-full bg-[#F2C9D6] px-4 py-2 text-[16px] font-medium leading-snug text-[#6E1736]">{fraseAMais(oferta.recebe - oferta.pagaAno)}</p>

      <div className="mt-6 space-y-3">
        <Bloco icone={Gift} rotulo="Presente de boas-vindas, já é seu" titulo={oferta.entradaNome} className="bg-[#F2C9D6] text-[#6E1736]" />
        <Bloco icone={Wallet} rotulo="Foi sorteada, use no que quiser" titulo={`${formatarReaisCurto(oferta.credito)} em crédito`} className={tom.bloco} />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[20px] bg-[#A52751] p-5 text-white">
          <p className="flex min-w-0 items-center gap-4">
            <span className="text-[56px] font-medium leading-none tracking-[-0.04em] tabular-nums">{Math.round(plano.desconto * 100)}%</span>
            <span className="text-[18px] font-medium leading-snug">de desconto em todos os procedimentos</span>
          </p>
          {precosEm && (
            <a href={`#${precosEm}`} className="inline-flex min-h-11 items-center gap-2 rounded-sm text-[16px] font-medium underline decoration-white/50 underline-offset-[6px] hover:decoration-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Ver os preços <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>

        {divideCredito(plano.slug, plano.nome) && (
          <Bloco icone={Users} rotulo={`Só no ${plano.nomeCurto}`} titulo="Divida com outra pessoa" className={tom.bloco}>
            <p className={`mt-1.5 text-[16px] leading-snug ${tom.mudo}`}>Sua mãe, irmã ou amiga também pode usar o seu crédito.</p>
          </Bloco>
        )}
      </div>

      {escolher && (
        <Button asChild size="lg" className="mt-6 w-full" variant={plano.destaque ? 'default' : 'outline'}>
          <Link to={`/adesao?plano=${plano.slug}`}>Escolher {plano.nomeCurto}</Link>
        </Button>
      )}
    </article>
  )
}

/** Os planos à venda, lado a lado. */
export function PlanosGrid({ planos, ...opcoes }: { planos: readonly PlanoPublico[] } & Opcoes) {
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      {planos.map((plano) => <CartaoPlano key={plano.slug} plano={plano} {...opcoes} />)}
    </div>
  )
}
