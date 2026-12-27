import { Convite } from '@/components/Convite'
import { Rodape } from '@/components/Rodape'
import { SiteHeader } from '@/components/SiteHeader'
import { TextoDoRegulamento } from '@/components/TextoDoRegulamento'
import { useAuth } from '@/hooks/use-auth'
import { useTitulo } from '@/hooks/use-titulo'
import { formatarData, formatarReais } from '@/lib/format'
import { CYCLE_MONTHS } from '@/lib/plans'
import { ofertaDoPlano } from '@/lib/procedimentos'
import { REGULAMENTO, VERSAO_REGULAMENTO } from '@/lib/regulamento'
import { useAdesaoAberta } from '@/lib/use-adesao-aberta'
import { usePlanosPublicos } from '@/lib/use-planos-publicos'

export default function Regulamento() {
  useTitulo('Regulamento')
  const planos = usePlanosPublicos()
  const { user } = useAuth()
  const aberta = useAdesaoAberta() === 'aberta'

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F2EF] text-[#2A1420]">
      <SiteHeader />
      <main id="conteudo" className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-20 pt-8 sm:px-[22px] md:pt-14">
        <h1 className="text-[clamp(44px,12vw,80px)] leading-[0.98]">Regulamento.</h1>
        <p className="mt-4 text-[17px] text-[#6B5560]">Versão de {formatarData(VERSAO_REGULAMENTO)}.</p>

        <div className="mt-10 grid gap-10 lg:grid-cols-[14rem_1fr] lg:gap-16">
          <nav aria-label="Seções do regulamento" className="lg:sticky lg:top-20 lg:self-start">
            <ul className="flex flex-wrap gap-x-5 lg:block">
              {[{ id: 'planos', titulo: 'Os planos' }, ...REGULAMENTO].map((secao) => (
                <li key={secao.id}>
                  <a href={`#${secao.id}`} className="inline-flex min-h-11 items-center rounded-sm text-[16px] text-[#6E1736] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736]">{secao.titulo}</a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="max-w-[42rem] text-[17px]">
            <section id="planos" className="mb-10 scroll-mt-6">
              <h2 className="text-[26px] leading-tight">Os planos</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {planos.map((plano) => (
                  <dl key={plano.slug} className="rounded-[20px] border border-[#E4D9D3] bg-white p-5 text-[16px]">
                    <div className="mb-3 font-display text-[26px] leading-none"><dt className="sr-only">Plano</dt><dd>{plano.nomeCurto}</dd></div>
                    {[
                      ['Mensalidade', `${CYCLE_MONTHS} de ${formatarReais(plano.mensalidade)}`],
                      ['Crédito', formatarReais(plano.credito)],
                      ['Desconto', `${Math.round(plano.desconto * 100)}%`],
                      ['Presente', ofertaDoPlano(plano).entradaNome],
                    ].map(([nome, valor]) => (
                      <div key={nome} className="flex items-baseline justify-between gap-3 py-1">
                        <dt className="text-[#6B5560]">{nome}</dt>
                        <dd className="text-right font-medium tabular-nums">{valor}</dd>
                      </div>
                    ))}
                  </dl>
                ))}
              </div>
            </section>
            <TextoDoRegulamento />
            {!user && <Convite aberta={aberta} className="mt-10" />}
          </div>
        </div>
      </main>
      <Rodape />
    </div>
  )
}
