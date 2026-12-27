import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Aceite, Campo } from '@/components/Campo'
import { Convite } from '@/components/Convite'
import { Rodape } from '@/components/Rodape'
import { SiteHeader } from '@/components/SiteHeader'
import { TituloDaEtapa } from '@/components/TituloDaEtapa'
import { Button } from '@/components/ui/button'
import { useTitulo } from '@/hooks/use-titulo'
import { LINHA_SORTEIO, PROMESSA_LISTA, TEXTO_OPTIN_LISTA } from '@/lib/copy'
import { focarPrimeiroErro } from '@/lib/foco'
import { ofertaDoPlano } from '@/lib/procedimentos'
import { formatarReaisCurto } from '@/lib/format'
import { origemDaVisita } from '@/lib/origem-da-visita'
import { CYCLE_MONTHS, GROUP_SIZE } from '@/lib/plans'
import { supabase, supabaseConfigured } from '@/lib/supabase'
import { useAdesaoAberta } from '@/lib/use-adesao-aberta'
import { usePlanosPublicos } from '@/lib/use-planos-publicos'
import { errosPorCampo, listaEsperaSchema, maskWhatsApp } from '@/lib/validations'

/** Erros que o banco devolve por campo. A mesma conferência já foi feita na tela. */
const ERROS_DO_BANCO: Record<string, Record<string, string>> = {
  nome: { nome: 'Confira o nome.' },
  whatsapp: { whatsapp: 'Confira o WhatsApp, com DDD.' },
  instagram: { instagram: 'Confira o @ do Instagram ou deixe em branco.' },
  autorizacao: { autorizou: 'Marque a autorização para entrar na lista.' },
}

const LINK = 'inline-flex min-h-11 items-center rounded-sm text-[17px] font-medium text-[#6E1736] underline decoration-[#E58DA8] underline-offset-[6px] hover:decoration-[#6E1736] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736]'

export default function ListaEspera() {
  useTitulo('Lista de espera')
  const { search } = useLocation()
  const [origem] = useState(() => origemDaVisita(search))
  const planos = usePlanosPublicos()
  const aberta = useAdesaoAberta() === 'aberta'
  const [nome, setNome] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [instagram, setInstagram] = useState('')
  const [autorizou, setAutorizou] = useState(false)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [falha, setFalha] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  function mostrar(novos: Record<string, string>) {
    setErros(novos)
    focarPrimeiroErro(novos)
  }

  async function enviar(event: React.FormEvent) {
    event.preventDefault()
    setFalha(null)
    const validacao = listaEsperaSchema.safeParse({ nome, whatsapp, instagram, autorizou })
    if (validacao.success === false) return mostrar(errosPorCampo(validacao.error))
    setErros({})
    if (!supabaseConfigured) return setFalha('A lista não está ligada neste ambiente. Nenhum dado foi enviado.')
    setEnviando(true)
    const { data, error } = await supabase.rpc('registrar_lista_espera', {
      p_nome: validacao.data.nome,
      p_whatsapp: validacao.data.whatsapp,
      p_opt_in_whatsapp: true,
      p_instagram: validacao.data.instagram,
      p_origem: origem,
    })
    setEnviando(false)
    const resposta = data as { ok?: boolean; erro?: string } | null
    if (!error && resposta?.ok) return setEnviado(true)
    const doCampo = ERROS_DO_BANCO[resposta?.erro ?? '']
    if (doCampo) return mostrar(doCampo)
    setFalha('Não deu para entrar na lista agora. Confira sua internet e tente de novo.')
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F2EF] text-[#2A1420]">
      <SiteHeader convite="nunca" />
      <main id="conteudo" className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-16 pt-8 sm:px-[22px] md:pt-14">
        {enviado ? (
          <div className="max-w-[38rem]">
            <TituloDaEtapa>Você está na lista.</TituloDaEtapa>
            <p className="mt-5 text-pretty text-[18px] leading-relaxed text-[#6B5560]">
              {aberta ? 'A clínica vai chamar você no WhatsApp' : 'Quando as vagas abrirem, a clínica chama você no WhatsApp'} <strong className="whitespace-nowrap font-medium text-[#2A1420]">{whatsapp}</strong>.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button asChild size="lg"><Link to="/">Conhecer o clube</Link></Button>
              <button type="button" className={LINK} onClick={() => setEnviado(false)}>Corrigir o número</button>
            </div>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <h1 className="text-balance text-[clamp(44px,12vw,80px)] leading-[0.98]">Entre na lista.</h1>
              <p className="mt-4 max-w-[34rem] text-pretty text-[18px] leading-relaxed text-[#6B5560]">
                {aberta ? 'As vagas estão abertas agora. Reserve a sua ou deixe seu WhatsApp, e a clínica fala com você.' : PROMESSA_LISTA}
              </p>
              {aberta && <Convite aberta className="mt-6" />}
            </div>

            <form noValidate onSubmit={enviar} className="space-y-6 rounded-[28px] border border-[#E4D9D3] bg-white p-5 sm:p-8 lg:row-span-2">
              <Campo id="nome" rotulo="Nome" required autoComplete="name" autoCapitalize="words" value={nome} onChange={(event) => setNome(event.target.value)} erro={erros.nome} />
              <Campo
                id="whatsapp"
                rotulo="WhatsApp com DDD"
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(43) 98888-7777"
                value={whatsapp}
                onChange={(event) => setWhatsapp(maskWhatsApp(event.target.value))}
                erro={erros.whatsapp}
              />
              <Campo
                id="instagram"
                rotulo={<>Instagram <span className="font-normal text-[#6B5560]">(opcional)</span></>}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="@seuperfil"
                value={instagram}
                onChange={(event) => setInstagram(event.target.value)}
                erro={erros.instagram}
              />
              <Aceite id="autorizou" required marcado={autorizou} onMudar={setAutorizou} erro={erros.autorizou}>{TEXTO_OPTIN_LISTA}</Aceite>
              {falha && <p role="alert" className="text-[16px] leading-snug text-destructive">{falha}</p>}
              <Button type="submit" size="lg" className="w-full" disabled={enviando}>{enviando ? 'Enviando…' : 'Entrar na lista'}</Button>
            </form>

            <section aria-labelledby="resumo" className="self-end">
              <h2 id="resumo" className="text-[30px] leading-tight">O clube em resumo</h2>
              <ul className="mt-4 max-w-[34rem] border-b border-[#D9CCC5] text-[17px] leading-relaxed text-[#6B5560]">
                <li className="border-t border-[#D9CCC5] py-3.5">Um grupo de até {GROUP_SIZE} pessoas, na clínica da Giulia Assis, em Londrina.</li>
                {planos.map((plano) => (
                  <li key={plano.slug} className="border-t border-[#D9CCC5] py-3.5">
                    <span className="font-medium text-[#2A1420]">{plano.nomeCurto}:</span> {CYCLE_MONTHS} mensalidades de {formatarReaisCurto(plano.mensalidade)}, {ofertaDoPlano(plano).entradaNome.toLowerCase()} de presente de boas-vindas e {formatarReaisCurto(plano.credito)} em crédito ao ser sorteada.
                  </li>
                ))}
                <li className="border-t border-[#D9CCC5] py-3.5">{LINHA_SORTEIO}</li>
              </ul>
              <Link to="/" className={`mt-3 ${LINK}`}>Ver como funciona</Link>
            </section>
          </div>
        )}
      </main>
      <Rodape />
    </div>
  )
}
