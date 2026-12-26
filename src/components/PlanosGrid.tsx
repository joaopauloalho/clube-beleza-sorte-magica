import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { formatarReais } from '@/lib/format'
import type { PlanoPublico } from '@/lib/planos-publicos'
import { CYCLE_MONTHS, frasePorDia } from '@/lib/plans'
import { exemploDoCredito, ofertaDoPlano } from '@/lib/procedimentos'
import { divideCredito } from '@/lib/saldo-credito'

const TOM = {
  suprema: { cartao: 'bg-[#2A1420] text-white', mudo: 'text-[#C9B8C0]', linha: 'border-white/15' },
  radiante: { cartao: 'border border-[#E4D9D3] bg-white text-[#2A1420]', mudo: 'text-[#6B5560]', linha: 'border-[#E4D9D3]' },
} as const

function CartaoPlano({ plano, escolher }: { plano: PlanoPublico; escolher: boolean }) {
  const tom = TOM[plano.slug]
  const oferta = ofertaDoPlano(plano)
  const exemplo = exemploDoCredito(plano.slug)
  const beneficios = [
    {
      nome: 'Crédito ao ser sorteada',
      valor: formatarReais(oferta.credito),
      nota: oferta.bonus > 0 ? `São ${formatarReais(oferta.bonus)} a mais do que as ${CYCLE_MONTHS} mensalidades somadas.` : null,
    },
    {
      nome: 'Na entrada',
      valor: oferta.entradaNome,
      nota: `Você marca com a primeira mensalidade paga. Na tabela, custa ${formatarReais(oferta.entradaTabela)}.`,
    },
    {
      nome: 'Preço de membro',
      valor: `${Math.round(plano.desconto * 100)}% de desconto`,
      nota: `Nos ${CYCLE_MONTHS} meses, com a mensalidade em dia.`,
    },
    {
      nome: 'Quem usa o crédito',
      valor: divideCredito(plano.slug, plano.nome) ? 'Você e mais uma pessoa' : 'Só você',
      nota: null,
    },
  ]

  return (
    <article aria-labelledby={`plano-${plano.slug}`} className={`flex min-w-0 flex-col rounded-[28px] p-6 md:p-8 ${tom.cartao}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 id={`plano-${plano.slug}`} className="text-[40px] leading-none md:text-[48px]">{plano.nomeCurto}</h3>
        {plano.destaque && <span className="rounded-full bg-[#A52751] px-3 py-1 text-[14px] font-medium text-white">Mais completo</span>}
      </div>
      <p className="mt-6 text-[34px] font-medium leading-none tracking-tight tabular-nums md:text-[40px]">
        {formatarReais(plano.mensalidade)}
        <span className={`ml-2 text-[16px] font-normal tracking-normal ${tom.mudo}`}>por mês</span>
      </p>
      <p className={`mt-2 text-[15px] leading-snug ${tom.mudo}`}>
        {CYCLE_MONTHS} mensalidades, {formatarReais(plano.total12)} no total. Dá {frasePorDia(plano.mensalidade)}.
      </p>

      <dl className={`mt-6 border-b ${tom.linha}`}>
        {beneficios.map((beneficio) => (
          <div key={beneficio.nome} className={`grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1 border-t py-3.5 ${tom.linha}`}>
            <dt className={`text-[15px] ${tom.mudo}`}>{beneficio.nome}</dt>
            <dd className="text-right text-[17px] font-medium tabular-nums">{beneficio.valor}</dd>
            {beneficio.nota && <dd className={`col-span-2 text-[15px] leading-snug ${tom.mudo}`}>{beneficio.nota}</dd>}
          </div>
        ))}
      </dl>

      <div className="mt-6">
        <h4 className="text-[17px] font-medium">Um exemplo do que cabe no crédito</h4>
        <ul className="mt-2 space-y-1.5 text-[15px]">
          {exemplo.itens.map((item) => (
            <li key={item.id} className="flex items-baseline justify-between gap-4">
              <span>{item.nome}</span>
              <span className={`tabular-nums ${tom.mudo}`}>{formatarReais(item.preco)}</span>
            </li>
          ))}
          <li className={`flex items-baseline justify-between gap-4 border-t pt-2 font-medium ${tom.linha}`}>
            <span>Total pelo preço de membro</span>
            <span className="tabular-nums">{formatarReais(exemplo.total)}</span>
          </li>
        </ul>
        <p className={`mt-2 text-[15px] leading-snug ${tom.mudo}`}>Pela tabela, a mesma lista custa {formatarReais(exemplo.totalNaTabela)}.</p>
      </div>

      {escolher && (
        <div className="mt-auto pt-6">
          <Button asChild size="lg" className="w-full" variant={plano.destaque ? 'default' : 'outline'}>
            <Link to={`/adesao?plano=${plano.slug}`}>Escolher {plano.nomeCurto}</Link>
          </Button>
        </div>
      )}
    </article>
  )
}

/** Os planos à venda, lado a lado. Com `escolher`, cada um ganha o link para a adesão. */
export function PlanosGrid({ planos, escolher = false }: { planos: readonly PlanoPublico[]; escolher?: boolean }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {planos.map((plano) => <CartaoPlano key={plano.slug} plano={plano} escolher={escolher} />)}
    </div>
  )
}
