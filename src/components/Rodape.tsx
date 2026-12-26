import { Link } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import { useAuth } from '@/hooks/use-auth'
import { NOME_DO_CLUBE } from '@/lib/copy'

const link = 'inline-flex min-h-11 items-center rounded-sm text-[15px] text-[#6E1736] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E1736]'

export function Rodape({ className = '' }: { className?: string }) {
  const { user } = useAuth()
  return (
    <footer className={`border-t border-[#E4D9D3] px-[22px] py-8 ${className}`}>
      <div className="mx-auto flex max-w-[1120px] flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Logo tom="amora" titulo={NOME_DO_CLUBE} className="block h-10 w-auto" />
          <p className="mt-2 text-[15px] text-[#6B5560]">Clínica da Giulia Assis, em Londrina.</p>
        </div>
        <nav aria-label="Rodapé" className="flex flex-wrap gap-x-6">
          <Link to="/#planos" className={link}>Planos</Link>
          <Link to="/regulamento" className={link}>Regulamento</Link>
          <Link to={user ? '/area' : '/entrar'} className={link}>{user ? 'Sua área' : 'Entrar'}</Link>
        </nav>
      </div>
    </footer>
  )
}
