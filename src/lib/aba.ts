/** sessionStorage que não derruba a página quando o navegador do aplicativo bloqueia o armazenamento. */
export function lerDaAba(chave: string): string | null {
  try {
    return window.sessionStorage.getItem(chave)
  } catch {
    return null
  }
}

export function guardarNaAba(chave: string, valor: string): void {
  try {
    window.sessionStorage.setItem(chave, valor)
  } catch {
    // Sem armazenamento, a visita segue normalmente.
  }
}
