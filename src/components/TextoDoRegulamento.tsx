import { REGULAMENTO } from '@/lib/regulamento'

/** O regulamento em seções. É o mesmo texto gravado no aceite. */
export function TextoDoRegulamento({ titulo: Titulo = 'h2', className = '' }: { titulo?: 'h2' | 'h3'; className?: string }) {
  return (
    <div className={`space-y-8 ${className}`}>
      {REGULAMENTO.map((secao) => (
        <section key={secao.id} id={Titulo === 'h2' ? secao.id : undefined} className="scroll-mt-6">
          <Titulo className="text-[26px] leading-tight">{secao.titulo}</Titulo>
          <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-[#A52751]">
            {secao.itens.map((item) => <li key={item} className="text-pretty leading-relaxed">{item}</li>)}
          </ul>
        </section>
      ))}
    </div>
  )
}
