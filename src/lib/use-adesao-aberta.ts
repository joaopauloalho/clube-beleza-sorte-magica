import { useEffect, useState } from 'react'
import { supabase, supabaseConfigured } from './supabase'

export type EstadoDaAdesao = 'carregando' | 'aberta' | 'fechada' | 'erro'

const REUSO_EM_MS = 5_000
let ultima: { em: number; resposta: Promise<EstadoDaAdesao> } | null = null

/** O topo e a página perguntam a mesma coisa ao abrir. Uma consulta serve para os dois. */
function consultar(): Promise<EstadoDaAdesao> {
  if (ultima && Date.now() - ultima.em < REUSO_EM_MS) return ultima.resposta
  const resposta = Promise.resolve(supabase.rpc('adesao_aberta')).then<EstadoDaAdesao>(({ data, error }) => {
    if (error) ultima = null
    return error ? 'erro' : data === true ? 'aberta' : 'fechada'
  })
  ultima = { em: Date.now(), resposta }
  return resposta
}

/** Se há grupo com vaga aberta. Quem abre as vagas é o operador, no painel. */
export function useAdesaoAberta(): EstadoDaAdesao {
  const [estado, setEstado] = useState<EstadoDaAdesao>(supabaseConfigured ? 'carregando' : 'fechada')

  useEffect(() => {
    if (!supabaseConfigured) return
    let ativo = true
    void consultar().then((resposta) => {
      if (ativo) setEstado(resposta)
    })
    return () => {
      ativo = false
    }
  }, [])

  return estado
}
