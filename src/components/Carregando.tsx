/** Espera de página ou de dados. */
export function Carregando({ texto = 'Carregando' }: { texto?: string }) {
  return (
    <div role="status" className="flex justify-center py-24">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#E4D9D3] border-t-[#A52751]" aria-hidden="true" />
      <span className="sr-only">{texto}</span>
    </div>
  )
}
