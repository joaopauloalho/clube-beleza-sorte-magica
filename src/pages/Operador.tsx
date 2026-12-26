import { useSearchParams } from 'react-router-dom'
import { Carregando } from '@/components/Carregando'
import { SelectNativo } from '@/components/SelectNativo'
import { SiteHeader } from '@/components/SiteHeader'
import { Toaster } from '@/components/ui/sonner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTitulo } from '@/hooks/use-titulo'
import { Grupos } from './operador/Grupos'
import { ListaDeEspera } from './operador/ListaDeEspera'
import { Membros } from './operador/Membros'
import { Pagamentos } from './operador/Pagamentos'
import { Sorteios } from './operador/Sorteios'
import { useOperador } from './operador/useOperador'
import { SimularPagamento } from './operador/SimularPagamento'
import { VisaoGeral } from './operador/VisaoGeral'

const ABAS = [
  { id: 'lista', rotulo: 'Lista de espera' },
  { id: 'grupos', rotulo: 'Grupos' },
  { id: 'geral', rotulo: 'Visão geral' },
  { id: 'membros', rotulo: 'Integrantes' },
  { id: 'pagamentos', rotulo: 'Pagamentos' },
  { id: 'sorteios', rotulo: 'Sorteios' },
]

/** Estas abas mostram um grupo por vez. */
const ABAS_DO_GRUPO = ['geral', 'membros', 'pagamentos', 'sorteios']

function SemGrupo() {
  return <p className="rounded-2xl border border-[#D9CCC5] bg-white p-5 text-[15px]">Ainda não existe grupo. Quando for a hora de vender, abra as vagas na aba Grupos.</p>
}

export default function Operador() {
  useTitulo('Painel')
  const op = useOperador()
  const [params, setParams] = useSearchParams()
  const abaPedida = params.get('aba')
  const aba = ABAS.some((item) => item.id === abaPedida) ? abaPedida : op.grupos.length > 0 ? 'geral' : 'lista'
  const escolhido = params.get('grupo') ?? ''
  const grupoId = op.grupos.some((grupo) => grupo.id === escolhido) ? escolhido : (op.grupos[0]?.id ?? '')

  function atualizar(parcial: { aba?: string; grupo?: string }) {
    const next = new URLSearchParams(params)
    if (parcial.aba) next.set('aba', parcial.aba)
    if (parcial.grupo) next.set('grupo', parcial.grupo)
    setParams(next, { replace: true })
  }

  function abrirCalendario(id: string) {
    atualizar({ aba: 'sorteios', grupo: id })
  }

  return (
    <div className="min-h-screen bg-[#F7F2EF] text-[#2A1420]">
      <SiteHeader />
      <main id="conteudo" className="mx-auto max-w-[1100px] space-y-5 px-[22px] py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-[40px] leading-tight">Painel da Giulia</h1>
          {op.grupos.length > 1 && ABAS_DO_GRUPO.includes(aba) && (
            <div>
              <label htmlFor="grupo" className="mb-1 block text-sm text-[#6B5560]">Grupo</label>
              <SelectNativo id="grupo" name="grupo" value={grupoId} onChange={(e) => atualizar({ grupo: e.target.value })}>
                {op.grupos.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
              </SelectNativo>
            </div>
          )}
        </div>
        {op.erro && <p role="alert" className="rounded-xl bg-white p-3 text-[#A52751]">{op.erro}</p>}
        {op.carregando ? (
          <Carregando />
        ) : (
          <Tabs value={aba} onValueChange={(valor) => atualizar({ aba: valor })} className="space-y-4">
            <TabsList className="h-auto flex-wrap justify-start bg-white">
              {ABAS.map((item) => <TabsTrigger key={item.id} className="min-h-11" value={item.id}>{item.rotulo}</TabsTrigger>)}
            </TabsList>
            <TabsContent value="lista"><ListaDeEspera op={op} /></TabsContent>
            <TabsContent value="geral">{grupoId ? <VisaoGeral op={op} grupoId={grupoId} /> : <SemGrupo />}</TabsContent>
            <TabsContent value="grupos"><Grupos op={op} onAbrirCalendario={abrirCalendario} /></TabsContent>
            <TabsContent value="membros">{grupoId ? <Membros key={grupoId} op={op} grupoId={grupoId} /> : <SemGrupo />}</TabsContent>
            <TabsContent value="sorteios">{grupoId ? <Sorteios key={grupoId} op={op} grupoId={grupoId} /> : <SemGrupo />}</TabsContent>
            <TabsContent value="pagamentos">{grupoId ? <Pagamentos key={grupoId} op={op} grupoId={grupoId} /> : <SemGrupo />}</TabsContent>
          </Tabs>
        )}
        <details className="rounded-xl bg-white p-3 text-sm">
          <summary className="cursor-pointer">Ferramenta de teste (devMode)</summary>
          <SimularPagamento chamar={op.chamar} />
        </details>
      </main>
      <Toaster />
    </div>
  )
}
