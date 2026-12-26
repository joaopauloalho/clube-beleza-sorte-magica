import { useState } from 'react'
import { SelectNativo } from '@/components/SelectNativo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { hojeEmSaoPaulo, primeiroDiaDoMes } from '@/lib/datas'
import { centavosDeTexto, formatarData, formatarReais } from '@/lib/format'
import { vagaReservada } from '@/lib/lista-operador'
import { mesesDoCiclo, vencimentoDoMes } from '@/lib/mensalidades'
import { linkWhatsapp, mensagemDeLembrete, mensagemUltimaCobranca, mesDaData, mesPorExtenso, numeroDaVaga } from '@/lib/operador-resumo'
import { um, type Membro, type Operador } from './useOperador'

const FORMAS = [
  { id: 'dinheiro', rotulo: 'Dinheiro' },
  { id: 'pix_direto', rotulo: 'Pix direto para a Giulia' },
  { id: 'cartao_presencial', rotulo: 'Cartão na clínica' },
  { id: 'outro', rotulo: 'Outro' },
]

function pagoNoMes(op: Operador, membroId: string, mes: string) {
  return op.pagamentos.some((p) => p.membro_id === membroId && p.status === 'pago' && primeiroDiaDoMes(p.competencia ?? p.created_at) === mes)
}

export function Pagamentos({ op, grupoId }: { op: Operador; grupoId: string }) {
  const hoje = hojeEmSaoPaulo()
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [alvo, setAlvo] = useState<Membro | null>(null)
  const [forma, setForma] = useState('dinheiro')
  const [valor, setValor] = useState('')
  const [observacao, setObservacao] = useState('')
  const [estornando, setEstornando] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [falha, setFalha] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const calendario = op.calendarios.filter((c) => c.grupo_id === grupoId)
  const primeiroSorteio = calendario.find((c) => c.mes === 1)?.data_prevista
  if (!primeiroSorteio) {
    return <p className="rounded-2xl border border-[#D9CCC5] bg-white p-5 text-[15px]">Este grupo ainda não começou, e ninguém paga antes do início. Os meses aparecem aqui quando você iniciar o grupo, na aba Grupos.</p>
  }

  // Abre no mês de hoje. Fora do ciclo, no primeiro ou no último mês.
  const meses = mesesDoCiclo(primeiroSorteio)
  const mes = escolhido ?? [...meses].reverse().find((item) => item <= hoje) ?? meses[0]
  const vencimento = vencimentoDoMes(mes)
  const nomeDoMesEscolhido = mesDaData(mes)
  const diaDoSorteio = calendario.some((c) => c.data_prevista === hoje && primeiroDiaDoMes(hoje) === mes)

  const ativos = op.membros.filter((m) => m.grupo_id === grupoId && m.status !== 'cancelado' && !vagaReservada(m.status))
  const devendo = ativos.filter((m) => !pagoNoMes(op, m.id, mes))

  function abrirBaixa(m: Membro) {
    setAlvo(m)
    setForma('dinheiro')
    setObservacao('')
    setFalha(null)
    setValor(String(Number(um(m.planos)?.preco ?? 0)).replace('.', ','))
  }

  async function confirmarBaixa() {
    if (!alvo) return
    const centavos = centavosDeTexto(valor)
    if (centavos == null) { setFalha('Informe o valor recebido, por exemplo 99 ou 99,00.'); return }
    setOcupado(true)
    const r = await op.chamar('/api/operador/pagamento-manual', { membroId: alvo.id, competencia: mes, valorCentavos: centavos, forma, observacao: observacao || null })
    setOcupado(false)
    if (r.erro) { setFalha(r.erro); return }
    setAviso(`Mensalidade de ${nomeDoMesEscolhido} de ${um(alvo.leads)?.nome ?? 'integrante'} marcada como paga.`)
    setAlvo(null)
  }

  async function confirmarEstorno() {
    if (!estornando) return
    setOcupado(true)
    const r = await op.chamar('/api/operador/pagamento-manual', { acao: 'estornar', pagamentoId: estornando, motivo })
    setOcupado(false)
    if (r.erro) { setFalha(r.erro); return }
    setAviso('Pagamento estornado.')
    setEstornando(null)
  }

  const manuaisDoMes = op.pagamentos.filter((p) => p.origem === 'manual' && p.status === 'pago' && p.grupo_id === grupoId && primeiroDiaDoMes(p.competencia ?? p.created_at) === mes)
  const erroNoDialogo = falha ? <p role="alert" className="text-sm text-[#A52751]">{falha}</p> : null

  return (
    <div className="space-y-4">
      <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
        <CardHeader className="space-y-3">
          <CardTitle className="font-display text-[24px] font-normal">Quem ainda não pagou</CardTitle>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <div className="w-full max-w-[240px] space-y-2">
              <Label htmlFor="mes">Mês da mensalidade</Label>
              <SelectNativo id="mes" name="mes" value={mes} onChange={(e) => setEscolhido(e.target.value)}>
                {meses.map((item, indice) => <option key={item} value={item}>{mesPorExtenso(item)} (mês {indice + 1})</option>)}
              </SelectNativo>
            </div>
            <p className="text-[15px] text-[#6B5560] sm:pb-2.5">
              {ativos.length - devendo.length} de {ativos.length} pagaram. {hoje > vencimento ? 'Venceu' : 'Vence'} em {formatarData(vencimento)}.
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-[#E4D9D3]">
            {devendo.length === 0 && <li className="py-3 text-[15px] text-[#6B5560]">Todas pagaram este mês.</li>}
            {devendo.map((m) => {
              const lead = um(m.leads)
              const preco = Number(um(m.planos)?.preco ?? 0)
              const nome = lead?.nome ?? ''
              const link = linkWhatsapp(lead?.whatsapp, diaDoSorteio
                ? mensagemUltimaCobranca(nome, formatarReais(preco), nomeDoMesEscolhido)
                : mensagemDeLembrete(nome, formatarReais(preco), nomeDoMesEscolhido, formatarData(vencimento)))
              return (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium">{lead?.nome ?? '—'} <span className="text-[#6B5560]">· nº {numeroDaVaga(m.cota)}</span></p>
                    <p className="text-sm text-[#6B5560]">{formatarReais(preco)}{m.mensalidade === 'em_atraso' ? ' · em atraso' : ''}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {link && <Button asChild size="sm" variant="outline"><a href={link} target="_blank" rel="noreferrer">{diaDoSorteio ? 'Última cobrança' : 'Lembrar'}</a></Button>}
                    <Button size="sm" aria-label={`Marcar ${nome} como paga`} onClick={() => abrirBaixa(m)}>Marcar como pago</Button>
                  </div>
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>

      {aviso && <p role="status" className="rounded-2xl border border-[#D9CCC5] bg-white p-4 text-[15px]">{aviso}</p>}

      <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
        <CardHeader><CardTitle className="font-display text-[24px] font-normal">Pagos à mão neste mês</CardTitle></CardHeader>
        <CardContent>
          <ul className="divide-y divide-[#E4D9D3]">
            {manuaisDoMes.length === 0 && <li className="py-3 text-[15px] text-[#6B5560]">Nenhum em {nomeDoMesEscolhido}.</li>}
            {manuaisDoMes.map((p) => {
              const nome = um(op.membros.find((membro) => membro.id === p.membro_id)?.leads)?.nome ?? '—'
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium">{nome}</p>
                    <p className="text-sm text-[#6B5560]">{FORMAS.find((f) => f.id === p.forma_manual)?.rotulo ?? p.forma_manual} · {formatarData(p.created_at)}{p.observacao ? ` · ${p.observacao}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{p.valor_centavos != null ? formatarReais(p.valor_centavos / 100) : '—'}</Badge>
                    <Button size="sm" variant="outline" aria-label={`Estornar o pagamento de ${nome}`} onClick={() => { setMotivo(''); setFalha(null); setEstornando(p.id) }}>Estornar</Button>
                  </div>
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>

      <Dialog open={alvo != null} onOpenChange={(aberto) => !aberto && setAlvo(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain">
          <DialogHeader>
            <DialogTitle>Marcar como pago</DialogTitle>
            <DialogDescription>{um(alvo?.leads)?.nome}, mensalidade de {mesPorExtenso(mes)}. Fica registrado quem marcou e quando.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Como foi pago</legend>
              {FORMAS.map((f) => (
                <label key={f.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                  <input type="radio" name="forma" className="size-5 accent-[#A52751]" value={f.id} checked={forma === f.id} onChange={() => setForma(f.id)} />
                  {f.rotulo}
                </label>
              ))}
            </fieldset>
            <div className="space-y-2">
              <Label htmlFor="valor">Valor recebido (R$)</Label>
              <Input id="valor" name="valor" className="h-11 text-base tabular-nums" inputMode="decimal" autoComplete="off" value={valor} onChange={(e) => setValor(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="obs">Observação {forma === 'outro' ? '(obrigatória)' : '(opcional)'}</Label>
              <Textarea id="obs" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
            </div>
            {erroNoDialogo}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAlvo(null)}>Cancelar</Button>
            <Button disabled={ocupado} onClick={() => void confirmarBaixa()}>Confirmar pagamento</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={estornando != null} onOpenChange={(aberto) => !aberto && setEstornando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Estornar pagamento</DialogTitle>
            <DialogDescription>A integrante volta a ficar sem esse mês pago. Se ela já foi sorteada, o crédito fica bloqueado de novo.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo-estorno">Motivo</Label>
            <Textarea id="motivo-estorno" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            {erroNoDialogo}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEstornando(null)}>Cancelar</Button>
            <Button disabled={ocupado || motivo.trim().length < 5} onClick={() => void confirmarEstorno()}>Estornar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
