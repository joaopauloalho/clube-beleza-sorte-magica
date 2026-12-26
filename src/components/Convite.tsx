import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { CTA_LISTA, CTA_VAGA } from '@/lib/copy'

/** O convite principal da página: a lista, enquanto as vagas estão fechadas, ou a adesão, quando abrem. */
export function Convite({ aberta, className }: { aberta: boolean; className?: string }) {
  return (
    <Button asChild size="lg" className={className}>
      <Link to={aberta ? '/adesao' : '/lista-espera'}>{aberta ? CTA_VAGA : CTA_LISTA}</Link>
    </Button>
  )
}
