import { useEffect, useRef, type ReactNode } from 'react'

/** Título de uma etapa nova na mesma página. Ao aparecer, volta ao topo e recebe o foco, para quem usa teclado ou leitor de tela. */
export function TituloDaEtapa({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    window.scrollTo(0, 0)
    ref.current?.focus({ preventScroll: true })
  }, [])

  return (
    <h1 ref={ref} tabIndex={-1} className={`text-balance text-[clamp(38px,9vw,56px)] leading-[1.02] outline-none ${className}`}>
      {children}
    </h1>
  )
}
