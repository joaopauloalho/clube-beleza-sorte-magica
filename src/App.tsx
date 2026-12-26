import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Routes, Route, useLocation, useNavigationType } from "react-router-dom";
import { Carregando } from "@/components/Carregando";
import { AuthProvider } from "@/hooks/use-auth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import ListaEspera from "./pages/ListaEspera";
import NotFound from "./pages/NotFound";

// Quem chega pelo link do Instagram baixa só a página inicial e a lista. O resto vem quando a pessoa abre.
const Adesao = lazy(() => import("./pages/Adesao"));
const Area = lazy(() => import("./pages/Area"));
const Entrar = lazy(() => import("./pages/Entrar"));
const Operador = lazy(() => import("./pages/Operador"));
const Regulamento = lazy(() => import("./pages/Regulamento"));

/** Página nova começa no topo, ou na seção do link. No botão voltar, o navegador devolve a posição de antes. */
function PosicaoDaPagina() {
  const { pathname, hash } = useLocation();
  const voltou = useNavigationType() === "POP";
  useEffect(() => {
    const secao = hash ? document.getElementById(hash.slice(1)) : null;
    if (secao) secao.scrollIntoView();
    else if (!voltou) window.scrollTo(0, 0);
  }, [pathname, hash, voltou]);
  return null;
}

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <PosicaoDaPagina />
      <Suspense fallback={<Carregando />}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/lista-espera" element={<ListaEspera />} />
          <Route path="/regulamento" element={<Regulamento />} />
          {/* Com as vagas fechadas, a própria página avisa e leva para a lista. Quem abre é o painel, em Grupos. */}
          <Route path="/adesao" element={<Adesao />} />
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/cadastro" element={<Navigate to="/adesao" replace />} />
          <Route path="/dashboard" element={<Navigate to="/area" replace />} />
          <Route path="/admin" element={<Navigate to="/operador" replace />} />
          <Route path="/area" element={<ProtectedRoute><Area /></ProtectedRoute>} />
          <Route path="/operador" element={<ProtectedRoute requireOperator><Operador /></ProtectedRoute>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  </BrowserRouter>
);

export default App;
