import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { CaminhoDoCredito } from '@/components/CaminhoDoCredito'
import { Convite } from '@/components/Convite'
import { GrupoVivo } from '@/components/GrupoVivo'
import { Logo } from '@/components/Logo'
import { PlanosGrid } from '@/components/PlanosGrid'
import { Rodape } from '@/components/Rodape'
import { SiteHeader } from '@/components/SiteHeader'
import { TabelaProcedimentos } from '@/components/TabelaProcedimentos'
import { useTitulo } from '@/hooks/use-titulo'
import { TAMANHO_MINIMO_DO_GRUPO } from '@/lib/calendarioDoGrupo'
import { DIA_PAGAMENTO, DIA_SORTEIO, fraseDoCiclo } from '@/lib/ciclo'
import {
  CTA_PLANOS, imaginePrimeiraMensalidade, LINHA_CHANCE, LINHA_DE_APOIO, LINHA_SORTEIO, NOME_DO_CLUBE, PASSOS,
  PROMESSA_CURTA, PROMESSA_LISTA, REGRA_SORTEIO, REGRAS_DO_CREDITO, TAGLINE,
} from '@/lib/copy'
import { origemDaVisita } from '@/lib/origem-da-visita'
import { CYCLE_MONTHS, GROUP_SIZE } from '@/lib/plans'
import { MENSALIDADES_PARA_O_RESTANTE } from '@/lib/regra-credito'
import { useAdesaoAberta } from '@/lib/use-adesao-aberta'
import { usePlanosPublicos } from '@/lib/use-planos-publicos'

// Pergunta sem resposta decidida não entra aqui. As pendências ficam em src/lib/copy.ts.
const PERGUNTAS = [
  { pergunta: 'Quando começo a pagar?', resposta: `${PROMESSA_CURTA} A clínica avisa a data antes.` },
  { pergunta: 'O grupo precisa encher para começar?', resposta: `Não. Ele pode começar com quem entrou, a partir de ${TAMANHO_MINIMO_DO_GRUPO} pessoas. O calendário dos sorteios é ajustado ao tamanho do grupo.` },
  { pergunta: 'Como funciona o sorteio?', resposta: `${REGRA_SORTEIO} ${LINHA_SORTEIO}` },
  { pergunta: 'E se eu for sorteada nos primeiros meses?', resposta: `Você já faz um procedimento, e o restante do crédito abre com a ${MENSALIDADES_PARA_O_RESTANTE}ª mensalidade paga. As mensalidades continuam até a ${CYCLE_MONTHS}ª.` },
  { pergunta: 'E se eu atrasar uma mensalidade?', resposta: 'Enquanto ela estiver em atraso, você fica fora do sorteio, o crédito fica bloqueado e vale o preço de tabela. Depois de regularizar, tudo volta a valer. O prazo do crédito não para de contar nesse período.' },
  { pergunta: 'Dá para dividir o crédito?', resposta: 'No Suprema, dá para dividir com outra pessoa. No Radiante, o uso é só da titular.' },
  { pergunta: 'Posso escolher qualquer procedimento?', resposta: 'O crédito vale para os procedimentos da clínica, pelo preço de membro do seu plano. Todo procedimento passa antes por uma avaliação.' },
]

const TITULO = 'text-balance text-[clamp(36px,5vw,60px)] leading-[1.03]'
const APOIO = 'max-w-[38rem] text-pretty text-[17px] leading-relaxed text-[#6B5560]'
const LINK = 'inline-flex min-h-11 items-center rounded-sm text-[17px] font-medium text-[#6E1736] underline decoration-[#E58DA8] underline-offset-[6px] hover:decoration-[#6E1736] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736]'

export default function Index() {
  useTitulo()
  const planos = usePlanosPublicos()
  const aberta = useAdesaoAberta() === 'aberta'
  const convite = useRef<HTMLDivElement>(null)
  const [conviteVisivel, setConviteVisivel] = useState(true)
  const principal = planos.find((plano) => plano.destaque) ?? planos[0]

  useEffect(() => {
    origemDaVisita(window.location.search)
  }, [])

  // No celular, a barra de baixo só aparece quando o convite do topo sai da tela.
  useEffect(() => {
    if (!convite.current || !('IntersectionObserver' in window)) return
    const observador = new IntersectionObserver(([entrada]) => setConviteVisivel(entrada.isIntersecting))
    observador.observe(convite.current)
    return () => observador.disconnect()
  }, [])

  return (
    <div className="min-h-screen bg-[#F7F2EF] text-[#2A1420]">
      <SiteHeader convite="computador" />
      <main id="conteudo">
        <section className="px-4 pb-6 pt-4 sm:px-[22px] md:pt-6">
          <div className="mx-auto grid max-w-[1120px] gap-4 lg:grid-cols-2">
            <div className="flex flex-col justify-between rounded-[28px] border border-[#E4D9D3] bg-white p-6 md:p-10">
              <div>
                <Logo tom="amora" titulo={NOME_DO_CLUBE} className="block h-auto w-full max-w-[240px]" />
                <h1 className="mt-8 text-balance text-[clamp(56px,14vw,96px)] leading-[0.96]">{TAGLINE}</h1>
                <p className="mt-5 max-w-[32rem] text-pretty text-[18px] leading-relaxed text-[#6B5560] md:text-[19px]">{LINHA_DE_APOIO}</p>
              </div>
              <div className="mt-8">
                <div ref={convite} className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <Convite aberta={aberta} />
                  <a href="#planos" className={LINK}>{CTA_PLANOS}</a>
                </div>
                <p className="mt-4 max-w-[32rem] text-pretty text-[15px] leading-relaxed text-[#6B5560]">
                  {aberta ? PROMESSA_CURTA : PROMESSA_LISTA} {LINHA_SORTEIO}
                </p>
              </div>
            </div>
            <GrupoVivo />
          </div>
        </section>

        <section id="planos" className="px-4 py-14 sm:px-[22px] md:py-24">
          <div className="mx-auto max-w-[1120px]">
            <h2 className={TITULO}>Dois planos, um grupo só.</h2>
            <p className={`mt-4 ${APOIO}`}>
              São até {GROUP_SIZE} vagas, com Radiante e Suprema no mesmo sorteio. O que muda é o crédito, o desconto e o procedimento de entrada.
            </p>
            <div className="mt-8">
              <PlanosGrid planos={planos} escolher={aberta} />
            </div>
            <p className="mt-5 max-w-[46rem] text-[15px] leading-relaxed text-[#6B5560]">{LINHA_SORTEIO} Os exemplos usam os preços atuais da clínica.</p>
            {!aberta && <Convite aberta={false} className="mt-6" />}
          </div>
        </section>

        <section className="px-4 py-14 sm:px-[22px] md:py-24">
          <div className="mx-auto grid max-w-[1120px] gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div>
              <h2 className={TITULO}>Como funciona.</h2>
              <p className={`mt-4 ${APOIO}`}>{fraseDoCiclo()}</p>
              <div className="mt-6 flex max-w-[24rem] items-center gap-3">
                <p className="rounded-2xl border border-[#E4D9D3] bg-white px-4 py-3 text-[15px] text-[#6B5560]">
                  <span className="block text-[30px] font-medium leading-none tabular-nums text-[#2A1420]">{DIA_PAGAMENTO}</span>pagamento
                </p>
                <span className="h-0.5 flex-1 bg-[#E58DA8]" aria-hidden="true" />
                <p className="rounded-2xl bg-[#A52751] px-4 py-3 text-[15px] text-white">
                  <span className="block text-[30px] font-medium leading-none tabular-nums">{DIA_SORTEIO}</span>sorteio
                </p>
              </div>
              <p className={`mt-6 ${APOIO}`}>{imaginePrimeiraMensalidade(principal.mensalidade, principal.credito)}</p>
            </div>
            <ol className="border-b border-[#D9CCC5]">
              {PASSOS.map((passo, indice) => (
                <li key={passo.titulo} className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-t border-[#D9CCC5] py-6 sm:grid-cols-[3.5rem_1fr]">
                  <span className="font-display text-[34px] leading-none text-[#A52751]" aria-hidden="true">{indice + 1}</span>
                  <div>
                    <h3 className="text-[28px] leading-tight">{passo.titulo}</h3>
                    <p className="mt-2 max-w-[34rem] text-pretty text-[17px] leading-relaxed text-[#6B5560]">{passo.descricao}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="credito" className="px-4 py-14 sm:px-[22px] md:py-24">
          <div className="mx-auto grid max-w-[1120px] gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div>
              <h2 className={TITULO}>Quando você usa o crédito.</h2>
              <dl className="mt-6 space-y-5">
                {REGRAS_DO_CREDITO.map((regra) => (
                  <div key={regra.titulo}>
                    <dt className="text-[17px] font-medium">{regra.titulo}</dt>
                    <dd className="mt-1 text-pretty text-[17px] leading-relaxed text-[#6B5560]">{regra.descricao}</dd>
                  </div>
                ))}
              </dl>
              <Link to="/regulamento" className={`mt-5 ${LINK}`}>Ler o regulamento completo</Link>
            </div>
            <CaminhoDoCredito />
          </div>
        </section>

        <section id="servicos" className="px-4 py-14 sm:px-[22px] md:py-24">
          <div className="mx-auto max-w-[1120px]">
            <h2 className={TITULO}>Preço de membro.</h2>
            <p className={`mt-4 ${APOIO}`}>Vale nos {CYCLE_MONTHS} meses, para usar o crédito e também para o que você fizer fora dele, com a mensalidade em dia.</p>
            <div className="mt-8">
              <TabelaProcedimentos planos={planos} />
            </div>
            <p className="mt-4 text-[15px] leading-relaxed text-[#6B5560]">Valores de referência. Todo procedimento passa antes por uma avaliação na clínica.</p>
          </div>
        </section>

        <section className="px-4 py-14 sm:px-[22px] md:py-24">
          <div className="mx-auto grid max-w-[1120px] gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div>
              <h2 className={TITULO}>Perguntas.</h2>
              <p className={`mt-4 ${APOIO}`}>{LINHA_CHANCE}</p>
            </div>
            <Accordion type="single" collapsible className="border-t border-[#D9CCC5]">
              {PERGUNTAS.map((item) => (
                <AccordionItem key={item.pergunta} value={item.pergunta} className="border-[#D9CCC5]">
                  <AccordionTrigger className="gap-4 py-5 text-left text-[18px] leading-snug hover:no-underline [&>svg]:h-5 [&>svg]:w-5 [&>svg]:text-[#A52751]">{item.pergunta}</AccordionTrigger>
                  <AccordionContent className="max-w-[38rem] pb-6 text-pretty text-[17px] leading-relaxed text-[#6B5560]">{item.resposta}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="px-4 pb-14 sm:px-[22px]">
          <div className="mx-auto max-w-[1120px] rounded-[28px] bg-[#6E1736] px-6 py-12 text-white md:px-12 md:py-20">
            <h2 className={TITULO}>{aberta ? 'Reserve a sua vaga.' : 'Entre na lista.'}</h2>
            <p className="mt-4 max-w-[34rem] text-pretty text-[18px] leading-relaxed text-[#F2C9D6]">{aberta ? PROMESSA_CURTA : PROMESSA_LISTA}</p>
            <Convite aberta={aberta} className="mt-8 bg-white text-[#6E1736] hover:bg-[#F2C9D6]" />
          </div>
        </section>
      </main>
      <Rodape className="pb-28 md:pb-8" />

      <div
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[rgba(42,20,32,0.94)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,visibility] duration-200 ease-out md:hidden ${conviteVisivel ? 'invisible translate-y-full' : 'visible translate-y-0'}`}
      >
        <Convite aberta={aberta} className="w-full" />
      </div>
    </div>
  )
}
