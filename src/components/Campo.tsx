import type { ComponentProps, ReactNode } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

function MensagemDeErro({ id, children }: { id: string; children: string }) {
  return <p id={id} className="text-[15px] leading-snug text-destructive">{children}</p>
}

/** Campo com rótulo, ajuda e erro ao lado dele. A letra tem 16px para o celular não dar zoom ao tocar. */
export function Campo({ id, rotulo, ajuda, erro, ...input }: ComponentProps<typeof Input> & {
  id: string
  rotulo: ReactNode
  ajuda?: string
  erro?: string
}) {
  const descricao = [ajuda && `${id}-ajuda`, erro && `${id}-erro`].filter(Boolean).join(' ')
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-[15px]">{rotulo}</Label>
      <Input
        id={id}
        name={id}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricao || undefined}
        className={`h-12 rounded-xl bg-white text-base md:text-base ${erro ? 'border-destructive' : ''}`}
        {...input}
      />
      {ajuda && <p id={`${id}-ajuda`} className="text-[15px] leading-snug text-[#6B5560]">{ajuda}</p>}
      {erro && <MensagemDeErro id={`${id}-erro`}>{erro}</MensagemDeErro>}
    </div>
  )
}

/** Caixa de aceite. A caixa, o texto e o espaço entre eles são uma área de toque só. */
export function Aceite({ id, marcado, onMudar, erro, required, children }: {
  id: string
  marcado: boolean
  onMudar: (marcado: boolean) => void
  erro?: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-[15px] font-normal leading-snug">
        <Checkbox
          id={id}
          checked={marcado}
          required={required}
          onCheckedChange={(valor) => onMudar(valor === true)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${id}-erro` : undefined}
          className="h-6 w-6 rounded-md [&_svg]:h-5 [&_svg]:w-5"
        />
        <span className="pt-0.5">{children}</span>
      </Label>
      {erro && <MensagemDeErro id={`${id}-erro`}>{erro}</MensagemDeErro>}
    </div>
  )
}
