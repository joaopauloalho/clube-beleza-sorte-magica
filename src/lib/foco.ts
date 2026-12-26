/** Leva o foco ao primeiro campo com erro. Os ids dos campos são os nomes usados na validação. */
export function focarPrimeiroErro(erros: Record<string, string>) {
  const primeiro = Object.keys(erros)[0]
  if (primeiro) document.getElementById(primeiro)?.focus()
}
