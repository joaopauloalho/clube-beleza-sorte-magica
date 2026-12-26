import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** Lista de opções do próprio aparelho: no celular abre a roda do sistema, sem janela por cima. */
export function SelectNativo({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'h-11 w-full rounded-xl border border-input bg-white px-3 text-base text-[#2A1420] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...props}
    />
  )
}
