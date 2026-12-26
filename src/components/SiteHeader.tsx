import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Logo } from '@/components/Logo'
import { CTA_LISTA, CTA_VAGA, NOME_DO_CLUBE } from '@/lib/copy'
import { useAdesaoAberta } from '@/lib/use-adesao-aberta'

const link = 'inline-flex h-11 items-center rounded-sm text-[15px] text-[#F7F2EF]/85 hover:text-[#F7F2EF] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70'

/** `convite`: onde o botão de entrar aparece no topo. Nas páginas que já têm o próprio botão, ele some. */
export function SiteHeader({ convite = 'sempre' }: { convite?: 'sempre' | 'computador' | 'nunca' }) {
  const { user, isOperator, signOut } = useAuth()
  const aberta = useAdesaoAberta() === 'aberta'

  return (
    <header className="sticky top-0 z-50 bg-[rgba(42,20,32,0.94)] pt-[env(safe-area-inset-top)] backdrop-blur-[20px] backdrop-saturate-[1.8]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-[#2A1420]">
        Ir para o conteúdo
      </a>
      <nav className="mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-3 px-[22px]" aria-label="Principal">
        <Link to="/" aria-label={NOME_DO_CLUBE} className="inline-flex h-11 items-center rounded-sm hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
          <Logo tom="branco" descritor={false} titulo={NOME_DO_CLUBE} className="h-7 w-auto sm:h-8" />
        </Link>
        <div className="flex items-center gap-4 sm:gap-6">
          {user ? (
            <>
              <Link to="/area" className={link}>Sua área</Link>
              {isOperator && <Link to="/operador" className={link}>Painel</Link>}
              <button type="button" className={link} onClick={() => void signOut()}>Sair</button>
            </>
          ) : (
            <>
              <Link to="/entrar" className={link}>Entrar</Link>
              {convite !== 'nunca' && (
                <Link
                  to={aberta ? '/adesao' : '/lista-espera'}
                  className={`${convite === 'computador' ? 'hidden sm:inline-flex' : 'inline-flex'} h-11 items-center rounded-full bg-[#A52751] px-4 text-[15px] font-medium text-white transition-colors hover:bg-[#8B1F44] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
                >
                  {aberta ? CTA_VAGA : CTA_LISTA}
                </Link>
              )}
            </>
          )}
        </div>
      </nav>
    </header>
  )
}
