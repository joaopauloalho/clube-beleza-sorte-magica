import { CreditCard, Gift, Heart, Wallet } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { CaminhoDoCredito } from '@/components/CaminhoDoCredito'
import { Convite } from '@/components/Convite'
import { GrupoVivo } from '@/components/GrupoVivo'
import { PlanosGrid } from '@/components/PlanosGrid'
import { Rodape } from '@/components/Rodape'
import { SiteHeader } from '@/components/SiteHeader'
import { TabelaProcedimentos } from '@/components/TabelaProcedimentos'
import { useTitulo } from '@/hooks/use-titulo'
import { TAMANHO_MINIMO_DO_GRUPO } from '@/lib/calendarioDoGrupo'
import { fraseDoCiclo } from '@/lib/ciclo'
import {
  CTA_PLANOS, fraseAMais, frasePorDia, LINHA_CHANCE, LINHA_DE_APOIO, LINHA_SORTEIO, PRAZO_DO_CREDITO,
  PROMESSA_CURTA, PROMESSA_LISTA, REGRA_SORTEIO, TAGLINE,
} from '@/lib/copy'
import { formatarReaisCurto } from '@/lib/format'
import { origemDaVisita } from '@/lib/origem-da-visita'
import { CYCLE_MONTHS, GROUP_SIZE } from '@/lib/plans'
import { ofertaDoPlano } from '@/lib/procedimentos'
import { useAdesaoAberta } from '@/lib/use-adesao-aberta'
import { usePlanosPublicos } from '@/lib/use-planos-publicos'

// Pergunta sem resposta decidida não entra aqui. As pendências ficam em src/lib/copy.ts.
const PERGUNTAS = [
  { pergunta: 'Quando começo a pagar?', resposta: `${PROMESSA_CURTA} A clínica avisa a data antes.` },
  { pergunta: 'O grupo precisa encher para começar?', resposta: `Não. Ele pode começar com quem entrou, a partir de ${TAMANHO_MINIMO_DO_GRUPO} pessoas. O calendário dos sorteios é ajustado ao tamanho do grupo.` },
  { pergunta: 'Como funciona o sorteio?', resposta: `${fraseDoCiclo()} ${REGRA_SORTEIO} ${LINHA_SORTEIO}` },
  { pergunta: 'E se eu for sorteada nos primeiros meses?', resposta: `Você já pode usar o crédito inteiro. As mensalidades continuam até a ${CYCLE_MONTHS}ª.` },
  { pergunta: 'Até quando posso usar o crédito?', resposta: `Use quando quiser, ${PRAZO_DO_CREDITO}. A data é a mesma para todas. Depois dela, o saldo que sobrar deixa de valer.` },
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
  const oferta = ofertaDoPlano(principal)
  const vantagens = [
    { icone: CreditCard, titulo: 'Não precisa de cartão', texto: 'Dá para pagar no Pix.' },
    { icone: Wallet, titulo: frasePorDia(principal.mensalidade), texto: 'Cabe no bolso.' },
    { icone: Gift, titulo: 'Presente na entrada', texto: 'Já na primeira mensalidade.' },
    { icone: Heart, titulo: 'Todas são sorteadas', texto: 'Pagando em dia, ninguém fica de fora.' },
  ]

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
      <SiteHeader />
      <main id="conteudo">
        <section className="px-4 pb-4 pt-4 sm:px-[22px] md:pt-6">
          <div className="mx-auto grid max-w-[1120px] gap-4 lg:grid-cols-2">
            <div className="flex flex-col justify-between rounded-[28px] border border-[#E4D9D3] bg-white p-6 md:p-10">
              <div>
                <p className="inline-block rounded-full bg-[#F2C9D6] px-4 py-2 text-[16px] font-medium leading-snug text-[#6E1736]">São só {GROUP_SIZE} vagas</p>
                <h1 className="mt-6 text-balance text-[clamp(56px,14vw,96px)] leading-[0.96]">{TAGLINE}</h1>
                <p className="mt-5 max-w-[28rem] text-pretty text-[20px] leading-relaxed md:text-[22px]">{LINHA_DE_APOIO}</p>
              </div>
              <div className="mt-8">
                <div ref={convite} className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <Convite aberta={aberta} />
                  <a href="#planos" className={LINK}>{CTA_PLANOS}</a>
                </div>
                <p className="mt-4 text-[15px] leading-relaxed text-[#6B5560]">Clínica da Giulia Assis, em Londrina.</p>
              </div>
            </div>

            <div className="flex flex-col justify-center rounded-[28px] bg-[#2A1420] p-6 text-white md:p-10">
              <p className="text-[18px] text-[#C9B8C0]">Você paga</p>
              <p className="mt-1 text-[40px] font-medium leading-none tracking-tight tabular-nums">
                {formatarReaisCurto(principal.mensalidade)} <span className="text-[20px] font-normal tracking-normal text-[#C9B8C0]">por mês</span>
              </p>
              <p className="mt-8 text-[18px] text-[#F2C9D6]">e recebe no ano</p>
              <p className="mt-1 text-[clamp(64px,19vw,112px)] font-medium leading-none tracking-[-0.04em] tabular-nums">{formatarReaisCurto(oferta.recebe)}</p>
              <p className="mt-2 text-[22px] text-[#F2C9D6]">em procedimentos</p>
              <p className="mt-6 self-start rounded-full bg-[#F2C9D6] px-5 py-2.5 text-[18px] font-medium leading-snug text-[#6E1736]">{fraseAMais(oferta.recebe - oferta.pagaAno)}</p>
              <p className="mt-6 text-[15px] leading-relaxed text-[#C9B8C0]">No plano {principal.nomeCurto}, em {CYCLE_MONTHS} meses. {LINHA_SORTEIO}</p>
            </div>
          </div>

          <ul className="mx-auto mt-4 grid max-w-[1120px] grid-cols-2 gap-4 lg:grid-cols-4">
            {vantagens.map(({ icone: Icone, titulo, texto }) => (
              <li key={titulo} className="rounded-[20px] border border-[#E4D9D3] bg-white p-4 sm:p-5">
                <Icone className="h-7 w-7 text-[#A52751]" strokeWidth={1.5} aria-hidden="true" />
                <p className="mt-3 text-[17px] font-medium leading-snug">{titulo}</p>
                <p className="mt-1 text-[15px] leading-snug text-[#6B5560]">{texto}</p>
              </li>
            ))}
          </ul>

          <div className="mx-auto mt-4 max-w-[1120px]"><GrupoVivo /></div>
        </section>

        <section id="planos" className="px-4 py-14 sm:px-[22px] md:py-24">
          <div className="mx-auto max-w-[1120px]">
            <h2 className={TITULO}>Pague pouco. Receba muito mais.</h2>
            <div className="mt-8">
              <PlanosGrid planos={planos} escolher={aberta} precosEm="servicos" />
            </div>
            <p className="mt-5 max-w-[46rem] text-[15px] leading-relaxed text-[#6B5560]">{LINHA_SORTEIO} O presente entra na conta pelo preço de tabela da clínica.</p>
            {!aberta && <Convite aberta={false} className="mt-6" />}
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
          <div className="mx-auto max-w-[1120px]">
            <h2 className={TITULO}>É simples assim.</h2>
            <div className="mt-8">
              <CaminhoDoCredito />
            </div>
            <Link to="/regulamento" className={`mt-5 ${LINK}`}>Ler o regulamento completo</Link>
          </div>
        </section>

        <section className="px-4 py-6 sm:px-[22px]">
          <div className="mx-auto grid max-w-[1120px] overflow-hidden rounded-[28px] border border-[#E4D9D3] bg-white md:grid-cols-2">
            <img src="/giulia-assis.jpg" alt="Giulia Assis" width={640} height={640} loading="lazy" className="aspect-square h-full w-full object-cover" />
            <div className="flex flex-col justify-center p-6 md:p-12">
              <h2 className={TITULO}>Quem cuida de você.</h2>
              <p className="mt-5 text-[20px] font-medium leading-snug">Giulia Assis, biomédica esteta</p>
              <p className="mt-1 text-[16px] text-[#6B5560]">CRBM-6 4934, em Londrina</p>
              <p className={`mt-4 ${APOIO}`}>Todo procedimento começa com uma avaliação, para escolher o que faz sentido para você.</p>
              <Convite aberta={aberta} className="mt-6 self-start" />
            </div>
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
            <h2 className={TITULO}>São só {GROUP_SIZE} vagas.</h2>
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
