import { Navigate, useLocation } from 'react-router-dom'
import { Carregando } from '@/components/Carregando'
import { useAuth } from '@/hooks/use-auth'

interface ProtectedRouteProps {
  children: React.ReactNode
  requireOperator?: boolean
}

export function ProtectedRoute({ children, requireOperator = false }: ProtectedRouteProps) {
  const { session, papel, isOperator, loading } = useAuth()
  const { pathname, search } = useLocation()

  if (loading) return <Carregando />
  if (!session) return <Navigate to="/entrar" state={{ volta: pathname + search }} replace />
  if (requireOperator && papel === undefined) return <Carregando />
  if (requireOperator && !isOperator) return <Navigate to="/area" replace />

  return <>{children}</>
}
