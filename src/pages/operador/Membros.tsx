import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatarData } from '@/lib/format'
import { filtrarIntegrantes, rotuloSituacao, sorteadaDaLinha, vagaReservada, type FiltroDaTela } from '@/lib/lista-operador'
import type { SituacaoDaMensalidade } from '@/lib/mensalidades'
import { linkWhatsapp, numeroDaVaga, primeiroNome } from '@/lib/operador-resumo'
import { Creditos } from './Creditos'
import { um, type Membro, type Operador } from './useOperador'

const FILTROS: { id: FiltroDaTela; rotulo: string }[] = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'em_dia', rotulo: 'Em dia' },
  { id: 'atraso', rotulo: 'Em atraso' },
  { id: 'sorteadas', rotulo: 'Sorteadas' },
  { id: 'canceladas', rotulo: 'Canceladas' },
]

function variante(status: string, mensalidade: SituacaoDaMensalidade, sorteada: boolean): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (vagaReservada(status) || (status !== 'cancelado' && mensalidade === 'aguardando_primeira')) return 'outline'
  if (status === 'cancelado' || mensalidade === 'em_atraso') return 'destructive'
  return sorteada ? 'default' : 'secondary'
}

export function Membros({ op, grupoId }: { op: Operador; grupoId: string }) {
  const [filtro, setFiltro] = useState<FiltroDaTela>('todas')
  const [busca, setBusca] = useState('')
  const [baixando, setBaixando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [cancelando, setCancelando] = useState<Membro | null>(null)
  const [motivo, setMotivo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [falha, setFalha] = useState<string | null>(null)

  const linhas = useMemo(() => filtrarIntegrantes(op.membros.map((membro) => ({ ...membro, nome: um(membro.leads)?.nome ?? '' })), grupoId, filtro, busca), [op.membros, grupoId, filtro, busca])

  async function baixar() {
    setBaixando(true)
    setAviso(null)
    const resposta = await op.baixarCsv({ tipo: 'integrantes', grupoId, filtro, busca })
    setBaixando(false)
    if (resposta.erro) setAviso(resposta.erro)
  }

  async function cancelarReserva() {
    if (!cancelando) return
    setOcupado(true)
    const resposta = await op.chamar('/api/operador/grupos', { acao: 'cancelar_reserva', membroId: cancelando.id, motivo })
    setOcupado(false)
    if (resposta.erro) { setFalha(resposta.erro); return }
    setAviso(`Reserva de ${um(cancelando.leads)?.nome ?? 'integrante'} cancelada. A vaga voltou para o grupo.`)
    setCancelando(null)
  }

  return (
    <div className="space-y-4">
      <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="font-serif text-[24px] font-normal">Integrantes</CardTitle>
            <Button type="button" size="sm" variant="outline" disabled={baixando} onClick={() => void baixar()}>{baixando ? 'Baixando…' : 'Baixar planilha'}</Button>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por situação">
            {FILTROS.map((f) => (
              <Button key={f.id} size="sm" variant={filtro === f.id ? 'default' : 'outline'} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>{f.rotulo}</Button>
            ))}
          </div>
          <Input aria-label="Buscar por nome" name="busca" type="search" autoComplete="off" className="h-11 text-base" maxLength={80} placeholder="Buscar por nome" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {aviso && <p role="status" className="rounded-xl bg-[#F7F2EF] p-3 text-[15px]">{aviso}</p>}
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-[#E4D9D3]">
            {linhas.length === 0 && <li className="py-3 text-[15px] text-[#6B5560]">Ninguém nesse filtro.</li>}
            {linhas.map((m) => {
              const sorteada = sorteadaDaLinha(m.status, m.data_contemplacao)
              const lead = um(m.leads)
              const nome = lead?.nome ?? '—'
              const link = linkWhatsapp(lead?.whatsapp, `Oi, ${primeiroNome(lead?.nome)}! Aqui é a Giulia, do Clube Uniquas.`)
              return (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="break-words font-medium">{nome}{m.cota != null && <span className="text-[#6B5560]"> · nº {numeroDaVaga(m.cota)}</span>}</p>
                    <p className="text-sm text-[#6B5560]">{um(m.planos)?.nome ?? '—'}{m.data_contemplacao ? ` · sorteada em ${formatarData(m.data_contemplacao.slice(0, 10))}` : ''}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={variante(m.status, m.mensalidade, sorteada)}>{rotuloSituacao(m.status, m.mensalidade, sorteada)}</Badge>
                    {link && <Button asChild size="sm" variant="outline"><a href={link} target="_blank" rel="noreferrer">WhatsApp</a></Button>}
                    {vagaReservada(m.status) && (
                      <Button type="button" size="sm" variant="outline" aria-label={`Cancelar a reserva de ${nome}`} onClick={() => { setMotivo(''); setFalha(null); setCancelando(m) }}>Cancelar reserva</Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>

      <Creditos op={op} grupoId={grupoId} />

      <Dialog open={cancelando != null} onOpenChange={(aberto) => !aberto && setCancelando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar a reserva de {um(cancelando?.leads)?.nome}</DialogTitle>
            <DialogDescription>A vaga volta para o grupo e outra pessoa pode entrar. Ninguém foi cobrado. Ela não consegue reservar de novo sozinha pelo site.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo-cancelamento">Motivo</Label>
            <Textarea id="motivo-cancelamento" value={motivo} onChange={(evento) => setMotivo(evento.target.value)} />
          </div>
          {falha && <p role="alert" className="text-sm text-[#A52751]">{falha}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setCancelando(null)}>Voltar</Button>
            <Button type="button" disabled={ocupado || motivo.trim().length < 5} onClick={() => void cancelarReserva()}>Cancelar reserva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
