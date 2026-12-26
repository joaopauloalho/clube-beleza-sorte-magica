import { toast } from 'sonner'

/** Copia e avisa. Se o navegador bloquear, a pessoa ainda pode copiar à mão. */
export async function copiar(texto: string, sucesso: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(texto)
    toast.success(sucesso)
  } catch {
    toast.error('Não consegui copiar. Selecione o texto e copie à mão.')
  }
}
