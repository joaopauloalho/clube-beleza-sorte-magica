import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { guardarNaAba, lerDaAba } from './lib/aba'
import './index.css'

// Depois de uma publicação, os arquivos da versão anterior somem do servidor. Uma recarga busca os novos.
window.addEventListener('vite:preloadError', () => {
  const agora = String(Date.now())
  if (Number(agora) - Number(lerDaAba('uniquas:recarga') ?? 0) < 10_000) return
  guardarNaAba('uniquas:recarga', agora)
  if (lerDaAba('uniquas:recarga') === agora) window.location.reload()
})

createRoot(document.getElementById("root")!).render(<App />);
