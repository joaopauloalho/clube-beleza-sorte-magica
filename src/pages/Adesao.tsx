import { ChevronDown } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Aceite, Campo } from '@/components/Campo'
import { Carregando } from '@/components/Carregando'
import { Convite } from '@/components/Convite'
import { PlanosGrid } from '@/components/PlanosGrid'
import { Rodape } from '@/components/Rodape'
import { SiteHeader } from '@/components/SiteHeader'
import { TextoDoRegulamento } from '@/components/TextoDoRegulamento'
import { TituloDaEtapa } from '@/components/TituloDaEtapa'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useTitulo } from '@/hooks/use-titulo'
import { DIA_PAGAMENTO, DIA_SORTEIO } from '@/lib/ciclo'
import { CTA_VAGA, LINHA_SORTEIO, PROMESSA_CURTA, PROMESSA_LISTA, TEXTO_OPTIN_WHATSAPP } from '@/lib/copy'
import { focarPrimeiroErro } from '@/lib/foco'
import { formatarData, formatarReais } from '@/lib/format'
import { numeroDaVaga } from '@/lib/operador-resumo'
import type { PlanoPublico } from '@/lib/planos-publicos'
import { CYCLE_MONTHS } from '@/lib/plans'
import { ofertaDoPlano } from '@/lib/procedimentos'
import { textoDoPlanoEscolhido, VERSAO_REGULAMENTO } from '@/lib/regulamento'
import { supabase } from '@/lib/supabase'
import { useAdesaoAberta } from '@/lib/use-adesao-aberta'
import { usePlanosPublicos } from '@/lib/use-planos-publicos'
import { adesaoSchema, errosPorCampo, maskCPF, maskWhatsApp } from '@/lib/validations'

const LINK = 'inline-flex min-h-11 items-center rounded-sm text-[17px] font-medium text-[#6E1736] underline decoration-[#E58DA8] underline-offset-[6px] hover:decoration-[#6E1736] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736]'
const APOIO = 'mt-4 max-w-[38rem] text-pretty text-[18px] leading-relaxed text-[#6B5560]'

const SEM_REDE = 'Não deu para concluir agora. Confira sua internet e tente de novo.'

/** Respostas de reservar_cota que têm um campo para corrigir. */
const ERROS_DE_CAMPO: Record<string, Record<string, string>> = {
  nome: { nome: 'Confira o nome.' },
  cpf: { cpf: 'CPF inválido' },
  whatsapp: { whatsapp: 'Confira o WhatsApp, com DDD.' },
  regulamento: { aceitouRegulamento: 'É preciso aceitar o regulamento.' },
}

const ERROS_DA_RESERVA: Record<string, string> = {
  cadastro_existente: 'Este CPF ou WhatsApp já tem uma vaga em outra conta. Entre com o e-mail dela ou fale com a clínica.',
  vagas_fechadas: 'As vagas acabaram de fechar. Entre na lista para saber da próxima abertura.',
  pagina_desatualizada: 'O regulamento mudou depois que esta página abriu. Atualize a página para ler a versão nova.',
  plano_inexistente: 'Este plano não está mais à venda. Escolha outro.',
  reserva_cancelada: 'Sua reserva anterior foi cancelada. Fale com a clínica para voltar ao grupo.',
  nao_autenticado: 'Sua sessão terminou. Entre de novo para continuar.',
  sem_email: 'Sua conta está sem e-mail. Saia e crie a conta com um e-mail.',
  conflito: 'Outra reserva aconteceu ao mesmo tempo. Tente de novo.',
}

const ERROS_DA_CONTA: Record<string, string> = {
  weak_password: 'Essa senha é fácil de descobrir. Escolha outra, com letras e números.',
  over_email_send_rate_limit: 'Muitos cadastros ao mesmo tempo. Espere alguns minutos e tente de novo.',
  over_request_rate_limit: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  email_address_invalid: 'Este e-mail não foi aceito. Confira se está escrito certo.',
  email_address_not_authorized: 'Não conseguimos mandar o e-mail de confirmação. Fale com a clínica para reservar.',
}

type SituacaoDaConta = 'pronta' | 'confirmar_email' | 'outra_senha' | { erro: string }

/** Entra na conta. Sem conta ainda, cria. `soEntrar` evita mandar outro e-mail de confirmação. */
async function abrirConta(email: string, senha: string, volta: string, soEntrar: boolean): Promise<SituacaoDaConta> {
  const cadastro = soEntrar ? null : await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: volta } })
  if (cadastro?.data.session) return 'pronta'
  const erroDoCadastro = ERROS_DA_CONTA[cadastro?.error?.code ?? '']
  if (erroDoCadastro) return { erro: erroDoCadastro }
  const login = await supabase.auth.signInWithPassword({ email, password: senha })
  if (login.data.session) return 'pronta'
  if (login.error?.code === 'email_not_confirmed') return 'confirmar_email'
  if (login.error?.code === 'invalid_credentials') return 'outra_senha'
  return { erro: ERROS_DA_CONTA[login.error?.code ?? ''] ?? SEM_REDE }
}

function Pagina({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F2EF] text-[#2A1420]">
      <SiteHeader convite="nunca" />
      <main id="conteudo" className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-20 pt-8 sm:px-[22px] md:pt-14">{children}</main>
      <Rodape />
    </div>
  )
}

function ResumoDoPlano({ plano }: { plano: PlanoPublico }) {
  return (
    <dl className="border-b border-[#D9CCC5] text-[17px]">
      {[
        ['Plano', plano.nomeCurto],
        ['Mensalidade', `${CYCLE_MONTHS} de ${formatarReais(plano.mensalidade)}`],
        ['Crédito ao ser sorteada', formatarReais(plano.credito)],
        ['Presente de boas-vindas', ofertaDoPlano(plano).entradaNome],
        ['Preço de membro', `${Math.round(plano.desconto * 100)}% de desconto`],
      ].map(([nome, valor]) => (
        <div key={nome} className="flex items-baseline justify-between gap-4 border-t border-[#D9CCC5] py-3">
          <dt className="text-[#6B5560]">{nome}</dt>
          <dd className="text-right font-medium tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function Adesao() {
  useTitulo('Reservar vaga')
  const [params] = useSearchParams()
  const { session, loading, signOut } = useAuth()
  const planos = usePlanosPublicos()
  const vagas = useAdesaoAberta()
  // O plano fica no endereço: o botão voltar do celular leva de novo à escolha do plano.
  const plano = planos.find((item) => item.slug === params.get('plano')) ?? null

  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [cpf, setCpf] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [aceitou, setAceitou] = useState(false)
  const [optIn, setOptIn] = useState(false)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [falha, setFalha] = useState<ReactNode>(null)
  const [enviando, setEnviando] = useState(false)
  const [confirmarEmail, setConfirmarEmail] = useState(false)
  const [numero, setNumero] = useState<number | null>(null)
  const [jaTemVaga, setJaTemVaga] = useState(false)

  const contaId = session?.user.id
  useEffect(() => {
    if (!contaId) return
    let ativo = true
    supabase.from('membros').select('id').eq('user_id', contaId).maybeSingle().then(({ data }) => {
      if (ativo && data) setJaTemVaga(true)
    })
    return () => {
      ativo = false
    }
  }, [contaId])

  function mostrar(novos: Record<string, string>) {
    setErros(novos)
    focarPrimeiroErro(novos)
  }

  async function reservar(event: React.FormEvent) {
    event.preventDefault()
    if (!plano) return
    setFalha(null)
    const campos = { plano: plano.slug, nome, email, senha, cpf, whatsapp, aceitouRegulamento: aceitou, optInWhatsapp: optIn }
    const validacao = (session ? adesaoSchema.omit({ email: true, senha: true }) : adesaoSchema).safeParse(campos)
    if (validacao.success === false) return mostrar(errosPorCampo(validacao.error))
    setErros({})
    setEnviando(true)
    try {
      if (!session) {
        const conta = await abrirConta(email.trim(), senha, `${window.location.origin}/adesao?plano=${plano.slug}`, confirmarEmail)
        if (conta === 'confirmar_email') {
          if (confirmarEmail) setFalha('O e-mail ainda não foi confirmado. Toque no link da mensagem e tente de novo.')
          return setConfirmarEmail(true)
        }
        if (conta === 'outra_senha') {
          setConfirmarEmail(false)
          return setFalha(<>Este e-mail já tem cadastro, com outra senha. <Link className="underline underline-offset-4" to="/entrar" state={{ volta: `/adesao?plano=${plano.slug}` }}>Entre com ele</Link> para continuar.</>)
        }
        if (conta !== 'pronta') return setFalha(conta.erro)
      }
      const { data, error } = await supabase.rpc('reservar_cota', {
        p_plano_slug: plano.slug,
        p_nome: nome,
        p_cpf: cpf,
        p_whatsapp: whatsapp,
        p_aceitou_regulamento: aceitou,
        p_opt_in_whatsapp: optIn,
        p_versao_regulamento: VERSAO_REGULAMENTO,
      })
      setConfirmarEmail(false)
      const resposta = data as { ok?: boolean; status?: string; cota?: number; erro?: string } | null
      if (error || !resposta) return setFalha(SEM_REDE)
      if (resposta.ok) {
        setJaTemVaga(true)
        if (resposta.status === 'reservado') setNumero(resposta.cota ?? null)
        return
      }
      const doCampo = ERROS_DE_CAMPO[resposta.erro ?? '']
      if (doCampo) return mostrar(doCampo)
      setFalha(ERROS_DA_RESERVA[resposta.erro ?? ''] ?? SEM_REDE)
    } finally {
      setEnviando(false)
    }
  }

  if (numero !== null && plano) {
    return (
      <Pagina>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <TituloDaEtapa>Vaga reservada.</TituloDaEtapa>
            <p className={APOIO}>
              Seu número no grupo é <strong className="font-medium text-[#2A1420]">{numeroDaVaga(numero)}</strong>. É por ele que você acompanha os sorteios.
            </p>
            <Button asChild size="lg" className="mt-8"><Link to="/area">Abrir minha área</Link></Button>
          </div>
          <div className="space-y-8">
            <ResumoDoPlano plano={plano} />
            <section>
              <h2 className="text-[30px] leading-tight">O que acontece agora</h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-[17px] leading-relaxed text-[#6B5560] marker:text-[#A52751]">
                <li>A clínica avisa a data de início do grupo. Até lá, nada é cobrado.</li>
                <li>A primeira mensalidade vence no dia {DIA_PAGAMENTO} do mês de início.</li>
                <li>Com ela paga, você marca o seu presente de boas-vindas e já participa do sorteio do dia {DIA_SORTEIO}.</li>
              </ol>
            </section>
          </div>
        </div>
      </Pagina>
    )
  }

  if (jaTemVaga && !enviando) return <Navigate to="/area" replace />
  if (loading || vagas === 'carregando') return <Pagina><Carregando texto="Conferindo as vagas" /></Pagina>

  if (vagas !== 'aberta') {
    return (
      <Pagina>
        <TituloDaEtapa>{vagas === 'erro' ? 'Não deu para conferir as vagas.' : 'As vagas estão fechadas agora.'}</TituloDaEtapa>
        <p className={APOIO}>{vagas === 'erro' ? 'Confira sua internet e tente de novo.' : PROMESSA_LISTA}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          {vagas === 'erro' ? <Button size="lg" onClick={() => window.location.reload()}>Tentar de novo</Button> : <Convite aberta={false} />}
          <Link to="/#planos" className={LINK}>Ver os planos</Link>
        </div>
        {!session && <p className="mt-8 text-[17px] text-[#6B5560]">Já reservou? <Link to="/entrar" className="rounded-sm text-[#6E1736] underline underline-offset-4">Entre na sua área</Link>.</p>}
      </Pagina>
    )
  }

  if (!plano) {
    return (
      <Pagina>
        <TituloDaEtapa key="plano">Escolha o plano.</TituloDaEtapa>
        <p className={APOIO}>Passo 1 de 2. Os dois planos ficam no mesmo grupo e no mesmo sorteio.</p>
        <h2 className="sr-only">Os planos</h2>
        <div className="mt-8"><PlanosGrid planos={planos} escolher /></div>
        <p className="mt-5 text-[15px] leading-relaxed text-[#6B5560]">{LINHA_SORTEIO}</p>
      </Pagina>
    )
  }

  if (confirmarEmail) {
    return (
      <Pagina>
        <TituloDaEtapa key="email">Confirme seu e-mail.</TituloDaEtapa>
        <p className={APOIO}>
          Mandamos um link para <strong className="break-words font-medium text-[#2A1420]">{email}</strong>. Toque nele e volte aqui para terminar. A vaga ainda não está reservada.
        </p>
        <p className={APOIO}>Não achou a mensagem? Procure no spam.</p>
        {falha && <p role="alert" className="mt-6 max-w-[38rem] text-[17px] text-destructive">{falha}</p>}
        <form onSubmit={reservar} className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button type="submit" size="lg" disabled={enviando}>{enviando ? 'Conferindo…' : 'Já confirmei'}</Button>
          <button type="button" className={LINK} onClick={() => { setFalha(null); setConfirmarEmail(false) }}>Corrigir o e-mail</button>
        </form>
      </Pagina>
    )
  }

  return (
    <Pagina>
      <TituloDaEtapa key="dados">Reserve a sua vaga.</TituloDaEtapa>
      <p className={APOIO}>Passo 2 de 2. {PROMESSA_CURTA}</p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
        <section aria-label="Plano escolhido" className="lg:sticky lg:top-20 lg:self-start">
          <ResumoDoPlano plano={plano} />
          <Link to="/adesao" className={`mt-3 ${LINK}`}>Trocar de plano</Link>
        </section>

        <form noValidate onSubmit={reservar} className="space-y-6 rounded-[28px] border border-[#E4D9D3] bg-white p-5 sm:p-8">
          <Campo id="nome" rotulo="Nome completo" required autoComplete="name" autoCapitalize="words" value={nome} onChange={(event) => setNome(event.target.value)} erro={erros.nome} />
          {session ? (
            <p className="text-[16px] leading-relaxed text-[#6B5560]">
              Sua conta: <strong className="break-words font-medium text-[#2A1420]">{session.user.email}</strong>.{' '}
              <button type="button" className="rounded-sm text-[#6E1736] underline underline-offset-4" onClick={() => void signOut()}>Usar outra</button>
            </p>
          ) : (
            <>
              <Campo id="email" rotulo="E-mail" required type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} erro={erros.email} />
              <Campo id="senha" rotulo="Crie uma senha" required type="password" autoComplete="new-password" ajuda="Pelo menos 8 caracteres. Ela abre a sua área no site." value={senha} onChange={(event) => setSenha(event.target.value)} erro={erros.senha} />
            </>
          )}
          <Campo id="cpf" rotulo="CPF" required inputMode="numeric" autoComplete="off" ajuda="É uma vaga por pessoa, e o CPF identifica a sua." value={cpf} onChange={(event) => setCpf(maskCPF(event.target.value))} erro={erros.cpf} />
          <Campo id="whatsapp" rotulo="WhatsApp com DDD" required type="tel" inputMode="tel" autoComplete="tel" placeholder="(43) 98888-7777" value={whatsapp} onChange={(event) => setWhatsapp(maskWhatsApp(event.target.value))} erro={erros.whatsapp} />

          <details className="group rounded-[18px] bg-[#F7F2EF]">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-[18px] px-4 text-[17px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736] [&::-webkit-details-marker]:hidden">
              Ler o regulamento
              <ChevronDown className="h-5 w-5 shrink-0 text-[#A52751] transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <TextoDoRegulamento titulo="h3" className="px-4 pb-5 pt-2 text-[16px]" />
          </details>

          <Aceite id="aceitouRegulamento" required marcado={aceitou} onMudar={setAceitou} erro={erros.aceitouRegulamento}>
            Li e aceito o regulamento, versão de {formatarData(VERSAO_REGULAMENTO)}. {textoDoPlanoEscolhido(plano)}
          </Aceite>
          <Aceite id="optInWhatsapp" marcado={optIn} onMudar={setOptIn}>{TEXTO_OPTIN_WHATSAPP}</Aceite>

          {falha && <p role="alert" className="text-[16px] leading-snug text-destructive">{falha}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={enviando}>{enviando ? 'Reservando…' : CTA_VAGA}</Button>
        </form>
      </div>
    </Pagina>
  )
}
