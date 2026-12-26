import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useTitulo } from '@/hooks/use-titulo'

export default function NotFound() {
  useTitulo('Página não encontrada')
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F2EF] px-6">
      <div className="text-center">
        <h1 className="text-[40px] leading-tight">Página não encontrada.</h1>
        <Button asChild className="mt-6"><Link to="/">Voltar ao início</Link></Button>
      </div>
    </main>
  )
}
