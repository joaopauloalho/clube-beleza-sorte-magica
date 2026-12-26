export const LINHAS_POR_PAGINA = 1000

interface Pagina {
  data: unknown
  error: { message: string } | null
}

/**
 * O Supabase devolve no máximo 1.000 linhas por consulta, sem avisar que cortou.
 * Lê página por página. A consulta precisa ter uma ordem fixa.
 */
export async function lerTudo<T>(
  consultar: (de: number, ate: number) => PromiseLike<Pagina>,
): Promise<{ data: T[]; error: { message: string } | null }> {
  const linhas: T[] = []
  for (let de = 0; ; de += LINHAS_POR_PAGINA) {
    const { data, error } = await consultar(de, de + LINHAS_POR_PAGINA - 1)
    if (error) return { data: linhas, error }
    const pagina = (data ?? []) as T[]
    linhas.push(...pagina)
    if (pagina.length < LINHAS_POR_PAGINA) return { data: linhas, error: null }
  }
}
