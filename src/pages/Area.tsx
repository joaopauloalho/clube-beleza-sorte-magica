import { ChevronDown } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Carregando } from '@/components/Carregando'
import { Convite } from '@/components/Convite'
import { MeusSorteios, type CalendarioDaCliente } from '@/components/MeusSorteios'
import { Rodape } from '@/components/Rodape'
import { SiteHeader } from '@/components/SiteHeader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useTitulo } from '@/hooks/use-titulo'
import { DIA_PAGAMENTO } from '@/lib/ciclo'
import { LINHA_CHANCE, LINHA_SORTEIO, PROMESSA_CURTA, PROMESSA_LISTA } from '@/lib/copy'
import { hojeEmSaoPaulo } from '@/lib/datas'
import { formatarData, formatarReais } from '@/lib/format'
import { sorteadaDaLinha } from '@/lib/lista-operador'
import { mesesDoCiclo, mesesPagos, mesEmAberto, situacaoDaMensalidade, vencimentoDoMes, type PagamentoDoCiclo } from '@/lib/mensalidades'
import { mesPorExtenso, numeroDaVaga } from '@/lib/operador-resumo'
import { nomeCurtoDoPlano } from '@/lib/planos-publicos'
import { CYCLE_MONTHS, getPlanBySlug } from '@/lib/plans'
import { ofertaDoPlano } from '@/lib/procedimentos'
import { fimDoCiclo, fraseDoCredito, situacaoDoCredito } from '@/lib/regra-credito'
import { saldoDoCredito } from '@/lib/saldo-credito'
import { supabase } from '@/lib/supabase'
import { useAdesaoAberta } from '@/lib/use-adesao-aberta'

interface Membro { id: string; cota: number | null; status: string; data_contemplacao: string | null; plano_id: string; grupo_id: string }
interface Grupo { nome: string; cobranca_iniciada_em: string | null }
interface PlanoLinha { slug: string | null; nome: string; preco: number; credito_sorteio: number; preco_membro_pct: number | null }
interface Assinatura { status: string; checkout_url: string | null }
interface Credito { id: string; valor_centavos: number; mes: number; status: string }
interface Uso { id: string; credito_id: string; procedimento_nome: string; valor_centavos: number; data_uso: string; usado_por: string | null; status: string }

interface Dados {
  membro: Membro
  grupo: Grupo | null
  plano: PlanoLinha | null
  assinatura: Assinatura | null
  pagamentos: PagamentoDoCiclo[]
  creditos: Credito[]
  usos: Uso[]
  calendario: CalendarioDaCliente | null
}

const PIX: Record<string, string> = {
  checkout_criado: 'Falta autorizar o Pix Automático no aplicativo do seu banco.',
  ativa: 'O Pix Automático está ativo.',
  falha_cobranca: 'A última cobrança do Pix Automático não foi debitada.',
  saldo_insuficiente: 'O último débito do Pix Automático foi recusado por saldo insuficiente.',
  revogada: 'A autorização do Pix Automático foi cancelada no aplicativo do banco.',
  cancelada: 'O Pix Automático foi cancelado.',
  cancelada_fim_ciclo: 'O Pix Automático termina no fim do ciclo já pago.',
  cancelada_retentativas: 'O Pix Automático foi cancelado depois de várias tentativas de cobrança.',
}

const CARTAO = 'rounded-[28px] border border-[#E4D9D3] bg-white p-6 md:p-8'
const LINK = 'inline-flex min-h-11 items-center rounded-sm text-[16px] font-medium text-[#6E1736] underline decoration-[#E58DA8] underline-offset-[6px] hover:decoration-[#6E1736] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736]'

/** null: a conta ainda não tem vaga. Qualquer falha de leitura vira erro, para a tela não mostrar metade dos dados. */
async function carregarArea(userId: string): Promise<Dados | null> {
  const ler = <T,>({ data, error }: { data: unknown; error: unknown }): T => {
    if (error) throw error
    return data as T
  }
  const membro = ler<Membro | null>(await supabase.from('membros').select('id, cota, status, data_contemplacao, plano_id, grupo_id').eq('user_id', userId).maybeSingle())
  if (!membro) return null
  const [grupo, plano, assinatura, pagamentos, creditos, usos, calendario] = await Promise.all([
    supabase.from('grupos').select('nome, cobranca_iniciada_em').eq('id', membro.grupo_id).maybeSingle(),
    supabase.from('planos').select('slug, nome, preco, credito_sorteio, preco_membro_pct').eq('id', membro.plano_id).maybeSingle(),
    supabase.from('assinaturas').select('status, checkout_url').eq('membro_id', membro.id).maybeSingle(),
    supabase.from('pagamentos').select('status, competencia, created_at').eq('membro_id', membro.id),
    supabase.from('creditos').select('id, valor_centavos, mes, status').eq('membro_id', membro.id),
    supabase.from('usos_credito').select('id, credito_id, procedimento_nome, valor_centavos, data_uso, usado_por, status').eq('membro_id', membro.id).order('data_uso', { ascending: false }),
    supabase.rpc('meu_calendario'),
  ])
  const meses = ler<CalendarioDaCliente | null>(calendario)
  return {
    membro,
    grupo: ler(grupo),
    plano: ler(plano),
    assinatura: ler(assinatura),
    pagamentos: ler(pagamentos),
    creditos: ler(creditos),
    usos: ler(usos),
    calendario: meses?.ok && meses.meses.length > 0 ? meses : null,
  }
}

function Expansivel({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-sm text-[17px] font-medium text-[#6E1736] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736] [&::-webkit-details-marker]:hidden">
        {titulo}
        <ChevronDown className="h-5 w-5 shrink-0 text-[#A52751] transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  )
}

function CartaoDoCredito({ credito, dados, emDia, hoje }: { credito: Credito; dados: Dados; emDia: boolean; hoje: string }) {
  const usos = dados.usos.filter((uso) => uso.credito_id === credito.id)
  const saldo = saldoDoCredito(credito.valor_centavos, usos)
  const meses = dados.calendario?.meses ?? []
  const dataSorteio = meses.find((linha) => linha.mes === credito.mes)?.data ?? dados.membro.data_contemplacao?.slice(0, 10)
  const situacao = dataSorteio
    ? situacaoDoCredito({
        dataSorteio,
        fimDoCiclo: fimDoCiclo(meses.map((linha) => ({ mes: linha.mes, data_prevista: linha.data })), { data: dataSorteio, mes: credito.mes }),
        pagamentos: dados.pagamentos,
        usos,
        data: hoje,
      })
    : null

  return (
    <section aria-labelledby={`credito-${credito.id}`} className="rounded-[28px] bg-[#6E1736] p-6 text-white md:p-8">
      <h2 id={`credito-${credito.id}`} className="text-[30px] leading-tight">Seu crédito</h2>
      <p className="mt-4 text-[44px] font-medium leading-none tracking-tight tabular-nums">{formatarReais(saldo / 100)}</p>
      <p className="mt-2 text-[16px] text-[#F2C9D6]">de {formatarReais(credito.valor_centavos / 100)}{dataSorteio ? `, do sorteio de ${mesPorExtenso(dataSorteio)}` : ''}</p>
      <p className="mt-5 max-w-[36rem] text-pretty text-[17px] leading-relaxed">
        {credito.status !== 'liberado'
          ? 'O uso começa quando a clínica liberar.'
          : saldo <= 0
            ? 'Você já usou todo o crédito.'
            : emDia
              ? situacao && fraseDoCredito(situacao)
              : 'O crédito está bloqueado porque há mensalidade em atraso. Ele volta quando você regularizar, e o prazo continua contando.'}
      </p>
      {usos.length > 0 && (
        <ul className="mt-5 border-b border-white/15 text-[16px]">
          {usos.map((uso) => (
            <li key={uso.id} className="flex items-baseline justify-between gap-4 border-t border-white/15 py-3">
              <span>
                {uso.procedimento_nome}
                <span className="block text-[15px] text-[#F2C9D6]">{formatarData(uso.data_uso)}{uso.usado_por ? `, para ${uso.usado_por}` : ''}</span>
              </span>
              <span className="shrink-0 tabular-nums">{uso.status === 'estornado' ? 'Devolvido' : formatarReais(uso.valor_centavos / 100)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Autorizar o Pix Automático, quando a clínica liberar. Antes disso, o pagamento é combinado por mensagem. */
function FormaDePagamento({ assinatura, token }: { assinatura: Assinatura | null; token: string }) {
  const [liberada, setLiberada] = useState(false)
  const [abrindo, setAbrindo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    fetch('/api/adesao/cobranca', { headers: { Authorization: `Bearer ${token}` } })
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .then((json: { liberada?: boolean } | null) => {
        if (ativo) setLiberada(json?.liberada === true)
      })
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [token])

  async function autorizar() {
    setErro(null)
    setAbrindo(true)
    const resposta = await fetch('/api/adesao/cobranca', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => null)
    const json = await resposta?.json().catch(() => null) as { checkoutUrl?: string } | null
    if (json?.checkoutUrl) return window.location.assign(json.checkoutUrl)
    setAbrindo(false)
    setErro('Não deu para abrir o Pix Automático agora. Tente de novo em alguns minutos ou fale com a clínica.')
  }

  const podeAutorizar = liberada && (!assinatura || assinatura.status === 'checkout_criado')
  return (
    <div className="mt-4 space-y-3 text-[16px] leading-relaxed text-[#6B5560]">
      <p>{assinatura ? PIX[assinatura.status] ?? 'A clínica acompanha o seu Pix Automático.' : podeAutorizar ? 'Você pode deixar o pagamento no automático, pelo Pix.' : 'O pagamento é combinado com a clínica pelo WhatsApp.'}</p>
      {podeAutorizar && <Button type="button" onClick={() => void autorizar()} disabled={abrindo}>{abrindo ? 'Abrindo…' : 'Autorizar o Pix Automático'}</Button>}
      {erro && <p role="alert" className="text-destructive">{erro}</p>}
    </div>
  )
}

function Conteudo({ dados, token }: { dados: Dados; token: string }) {
  const { membro, grupo, plano, calendario } = dados
  const hoje = hojeEmSaoPaulo()
  const primeiroSorteio = calendario?.meses[0]?.data ?? null
  const comecou = Boolean(grupo?.cobranca_iniciada_em && primeiroSorteio)
  const sorteada = sorteadaDaLinha(membro.status, membro.data_contemplacao)
  const situacao = situacaoDaMensalidade({ pagamentos: dados.pagamentos, primeiroSorteio, hoje })
  const pagos = mesesPagos(dados.pagamentos)
  const aberto = mesEmAberto(primeiroSorteio, dados.pagamentos)
  const proximo = calendario?.meses.find((linha) => linha.estado === 'proximo')
  const noSite = getPlanBySlug(plano?.slug)

  const aviso = membro.status === 'cancelado'
    ? 'Sua reserva foi cancelada. Para voltar ao grupo, fale com a clínica.'
    : !comecou
      ? 'Sua vaga está reservada. O grupo ainda não começou, e nada é cobrado até lá. A clínica avisa a data.'
      : situacao === 'em_atraso'
        ? 'Há mensalidade em atraso. Até regularizar, você fica fora do sorteio e vale o preço de tabela.'
        : situacao === 'aguardando_primeira'
          ? `O grupo começou. A primeira mensalidade vence em ${formatarData(vencimentoDoMes(primeiroSorteio ?? hoje))}.`
          : 'Suas mensalidades estão em dia.'

  return (
    <div className="mt-8 grid items-start gap-4 lg:grid-cols-2">
      <section aria-label="Sua vaga" className="rounded-[28px] bg-[#2A1420] p-6 text-white md:p-8 lg:col-span-2">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div>
            <h2 className="text-[40px] leading-none md:text-[48px]">{plano ? nomeCurtoDoPlano(plano.nome) : 'Seu plano'}</h2>
            <p className="mt-3 max-w-[36rem] text-pretty text-[17px] leading-relaxed text-[#E9DDE2]">{aviso}</p>
          </div>
          <dl className="flex gap-10">
            <div>
              <dt className="text-[15px] text-[#C9B8C0]">Seu número</dt>
              <dd className="mt-1 text-[40px] font-medium leading-none tabular-nums">{numeroDaVaga(membro.cota)}</dd>
            </div>
            {comecou && proximo?.data && !sorteada && (
              <div>
                <dt className="text-[15px] text-[#C9B8C0]">Próximo sorteio</dt>
                <dd className="mt-1 text-[40px] font-medium leading-none tabular-nums">{formatarData(proximo.data).slice(0, 5)}</dd>
              </div>
            )}
          </dl>
        </div>
      </section>

      {dados.creditos.map((credito) => <CartaoDoCredito key={credito.id} credito={credito} dados={dados} emDia={situacao === 'em_dia'} hoje={hoje} />)}

      {comecou && membro.status !== 'cancelado' && primeiroSorteio && (
        <section aria-labelledby="mensalidades" className={CARTAO}>
          <h2 id="mensalidades" className="text-[30px] leading-tight">Mensalidades</h2>
          <p className="mt-3 text-[17px] leading-relaxed">
            {pagos.length} de {CYCLE_MONTHS} pagas.{' '}
            {aberto && <span className="text-[#6B5560]">A de {mesPorExtenso(aberto)}, de {formatarReais(Number(plano?.preco ?? 0))}, {vencimentoDoMes(aberto) < hoje ? 'venceu' : 'vence'} em {formatarData(vencimentoDoMes(aberto))}.</span>}
          </p>
          {aberto && <FormaDePagamento assinatura={dados.assinatura} token={token} />}
          <div className="mt-3">
            <Expansivel titulo={`Ver as ${CYCLE_MONTHS} mensalidades`}>
              <ol className="border-b border-[#E4D9D3] text-[16px]">
                {mesesDoCiclo(primeiroSorteio).map((mes) => {
                  const paga = pagos.includes(mes)
                  const atrasada = !paga && vencimentoDoMes(mes) < hoje
                  return (
                    <li key={mes} className="flex items-baseline justify-between gap-4 border-t border-[#E4D9D3] py-3">
                      <span className="first-letter:uppercase">{mesPorExtenso(mes)}</span>
                      <span className={paga ? 'text-[#6B5560]' : atrasada ? 'font-medium text-destructive' : 'tabular-nums text-[#6B5560]'}>
                        {paga ? 'Paga' : atrasada ? 'Em atraso' : `Vence em ${formatarData(vencimentoDoMes(mes)).slice(0, 5)}`}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </Expansivel>
          </div>
        </section>
      )}

      <section aria-labelledby="meu-plano" className={CARTAO}>
        <h2 id="meu-plano" className="text-[30px] leading-tight">O que o seu plano tem</h2>
        <ul className="mt-3 border-b border-[#E4D9D3] text-[17px] leading-relaxed">
          {!sorteada && <li className="border-t border-[#E4D9D3] py-3">{formatarReais(Number(plano?.credito_sorteio ?? 0))} em crédito ao ser sorteada</li>}
          <li className="border-t border-[#E4D9D3] py-3">{Number(plano?.preco_membro_pct ?? 0)}% de desconto na tabela da clínica, com a mensalidade em dia</li>
          {noSite && <li className="border-t border-[#E4D9D3] py-3">{ofertaDoPlano({ slug: noSite.slug, total12: noSite.total12, credito: noSite.credito }).entradaNome} na entrada, com a primeira mensalidade paga</li>}
          <li className="border-t border-[#E4D9D3] py-3">{CYCLE_MONTHS} mensalidades de {formatarReais(Number(plano?.preco ?? 0))}, sempre no dia {DIA_PAGAMENTO}</li>
        </ul>
        <Link to="/regulamento" className={`mt-3 ${LINK}`}>Ler o regulamento</Link>
      </section>

      {calendario && (
        <section aria-labelledby="sorteios" className={`${CARTAO} lg:col-span-2`}>
          <h2 id="sorteios" className="text-[30px] leading-tight">Sorteios do grupo</h2>
          <p className="mt-3 max-w-[40rem] text-pretty text-[17px] leading-relaxed text-[#6B5560]">{sorteada ? 'Você já foi sorteada. O calendário continua para as outras integrantes.' : LINHA_CHANCE}</p>
          <div className="mt-3">
            <Expansivel titulo={`Ver os ${CYCLE_MONTHS} meses`}>
              <MeusSorteios calendario={calendario} meuNumero={membro.cota} />
            </Expansivel>
          </div>
          {!sorteada && <p className="mt-3 text-[15px] text-[#6B5560]">{LINHA_SORTEIO}</p>}
        </section>
      )}
    </div>
  )
}

function SemVaga() {
  const aberta = useAdesaoAberta() === 'aberta'
  return (
    <div className="mt-6 max-w-[38rem]">
      <p className="text-pretty text-[18px] leading-relaxed text-[#6B5560]">Esta conta ainda não tem vaga no grupo. {aberta ? PROMESSA_CURTA : PROMESSA_LISTA}</p>
      <Convite aberta={aberta} className="mt-6" />
    </div>
  )
}

export default function Area() {
  useTitulo('Sua área')
  const { user, session } = useAuth()
  const [dados, setDados] = useState<Dados | null | undefined>(undefined)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    let ativo = true
    setErro(false)
    carregarArea(userId).then((lidos) => {
      if (ativo) setDados(lidos)
    }).catch(() => {
      if (ativo) setErro(true)
    })
    return () => {
      ativo = false
    }
  }, [userId, tentativa])

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F2EF] text-[#2A1420]">
      <SiteHeader />
      <main id="conteudo" className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-20 pt-8 sm:px-[22px] md:pt-14">
        <h1 className="text-[clamp(44px,12vw,64px)] leading-[0.98]">Sua área.</h1>
        {erro ? (
          <div role="alert" className="mt-6">
            <p className="text-[18px] leading-relaxed text-[#6B5560]">Não deu para carregar os seus dados. Confira sua internet e tente de novo.</p>
            <Button size="lg" className="mt-6" onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</Button>
          </div>
        ) : dados === undefined ? (
          <Carregando />
        ) : dados === null ? (
          <SemVaga />
        ) : (
          <Conteudo dados={dados} token={session?.access_token ?? ''} />
        )}
      </main>
      <Rodape />
    </div>
  )
}
