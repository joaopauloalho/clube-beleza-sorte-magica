import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Campo } from '@/components/Campo'
import { Rodape } from '@/components/Rodape'
import { SiteHeader } from '@/components/SiteHeader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useTitulo } from '@/hooks/use-titulo'
import { supabase, supabaseConfigured } from '@/lib/supabase'

const ERROS: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha não conferem.',
  email_not_confirmed: 'Falta confirmar o e-mail. Abra a mensagem de confirmação, que pode estar no spam, e toque no link.',
}

export default function Entrar() {
  useTitulo('Entrar')
  const { session } = useAuth()
  const { state } = useLocation()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Quem veio da adesão volta para ela. O caminho vem da própria navegação, nunca do endereço.
  if (session) return <Navigate to={(state as { volta?: string } | null)?.volta ?? '/area'} replace />

  async function entrar(event: React.FormEvent) {
    event.preventDefault()
    setErro(null)
    if (!supabaseConfigured) return setErro('O acesso não está ligado neste ambiente.')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setEnviando(false)
    if (error) setErro(ERROS[error.code ?? ''] ?? 'Não deu para entrar agora. Confira sua internet e tente de novo.')
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F2EF] text-[#2A1420]">
      <SiteHeader />
      <main id="conteudo" className="mx-auto w-full max-w-[28rem] flex-1 px-4 pb-16 pt-8 sm:px-[22px] md:pt-14">
        <h1 className="text-[clamp(44px,12vw,64px)] leading-[0.98]">Entrar.</h1>
        <form onSubmit={entrar} className="mt-8 space-y-6 rounded-[28px] border border-[#E4D9D3] bg-white p-5 sm:p-8">
          <Campo id="email" rotulo="E-mail" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} required />
          <Campo id="senha" rotulo="Senha" type="password" autoComplete="current-password" value={senha} onChange={(event) => setSenha(event.target.value)} required />
          {erro && <p role="alert" className="text-[16px] leading-snug text-destructive">{erro}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</Button>
        </form>
        <p className="mt-5 text-[16px] leading-relaxed text-[#6B5560]">
          Ainda não tem vaga? <Link className="rounded-sm text-[#6E1736] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736]" to="/adesao">Reserve a sua</Link>.
        </p>
      </main>
      <Rodape />
    </div>
  )
}
