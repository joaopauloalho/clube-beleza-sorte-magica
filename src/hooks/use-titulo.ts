import { useEffect } from 'react'
import { NOME_DO_CLUBE, TITULO_DO_SITE } from '@/lib/copy'

let primeiraPagina = true

/**
 * Título da aba do navegador. Sem texto, fica o título do site.
 * Ao trocar de página, leva o foco ao conteúdo: o link clicado sumiu, e o leitor de tela ficaria sem lugar.
 */
export function useTitulo(titulo?: string) {
  useEffect(() => {
    document.title = titulo ? `${titulo} | ${NOME_DO_CLUBE}` : TITULO_DO_SITE
    if (primeiraPagina) {
      primeiraPagina = false
      return
    }
    const conteudo = document.getElementById('conteudo')
    if (!conteudo || document.activeElement !== document.body) return
    conteudo.tabIndex = -1
    conteudo.focus({ preventScroll: true })
  }, [titulo])
}
