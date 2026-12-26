import { guardarNaAba, lerDaAba } from './aba'
import { origemConhecida, type Origem } from './lista-espera'

const CHAVE = 'uniquas:origem'

/** De onde a pessoa veio (?origem=...). Fica guardado na aba, para não se perder se ela passear pelo site antes de entrar na lista. */
export function origemDaVisita(busca: string): Origem {
  const doLink = new URLSearchParams(busca).get('origem')
  if (doLink) {
    guardarNaAba(CHAVE, origemConhecida(doLink))
    return origemConhecida(doLink)
  }
  return origemConhecida(lerDaAba(CHAVE))
}
