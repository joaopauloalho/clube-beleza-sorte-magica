import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from '@/lib/supabase'

export type Papel = 'admin' | 'operador' | null

interface AuthContextType {
  session: Session | null
  user: User | null
  /** undefined enquanto o papel da conta que entrou não chega. */
  papel: Papel | undefined
  isOperator: boolean
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [papelLido, setPapelLido] = useState<{ conta: string; papel: Papel } | null>(null)
  const [loading, setLoading] = useState(true)
  const conta = session?.user.id

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false)
      return
    }

    let ativo = true

    supabase.auth.getSession().then(({ data: { session: sessao } }) => {
      if (!ativo) return
      setSession(sessao)
      setLoading(false)
    }).catch(() => {
      if (ativo) setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, sessao) => {
      setSession(sessao)
    })

    return () => {
      ativo = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!conta) return
    let ativo = true
    void supabase.from('user_roles').select('role').eq('user_id', conta).maybeSingle().then(({ data }) => {
      const role = data?.role
      if (ativo) setPapelLido({ conta, papel: role === 'admin' || role === 'operador' ? role : null })
    })
    return () => {
      ativo = false
    }
  }, [conta])

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  const papelDaConta = papelLido?.conta === conta ? papelLido?.papel : undefined
  const papel = conta ? papelDaConta : null

  return (
    <AuthContext.Provider value={{
      session,
      user: session?.user ?? null,
      papel,
      isOperator: papel === 'admin' || papel === 'operador',
      loading,
      signOut,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const contexto = useContext(AuthContext)
  if (!contexto) throw new Error('useAuth deve ficar dentro de AuthProvider')
  return contexto
}
