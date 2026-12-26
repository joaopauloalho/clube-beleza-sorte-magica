import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { previsaoDoGrupo, somar, ULTIMO_MES_COM_SORTEIO } from '@/lib/calendarioDoGrupo'
import { hojeEmSaoPaulo, maisTarde } from '@/lib/datas'
import { formatarData } from '@/lib/format'
import { situacoesPorMembro, vencimentoDoMes } from '@/lib/mensalidades'
import { chanceDoProximoSorteio, mesDaData, resumirGrupo, textoDoCanal } from '@/lib/operador-resumo'
import { quantidadeDoMes } from '@/lib/sorteio'
import { copiar } from './copiar'
import type { Operador } from './useOperador'

function cotasDoSorteio(sorteados: unknown, op: Operador): number[] {
  if (!Array.isArray(sorteados)) return []
  const cotas = sorteados.map((item) => {
    if (typeof item === 'string') return op.membros.find((m) => m.id === item)?.cota ?? null
    if (item && typeof item === 'object') {
      const o = item as { cota?: unknown; membroId?: unknown; id?: unknown }
      if (typeof o.cota === 'number') return o.cota
      const id = typeof o.membroId === 'string' ? o.membroId : typeof o.id === 'string' ? o.id : null
      return id ? (op.membros.find((m) => m.id === id)?.cota ?? null) : null
    }
    return null
  })
  return cotas.filter((c): c is number => typeof c === 'number')
}

const quantos = (lista: unknown) => (Array.isArray(lista) ? lista.length : 0)
const sorteadas = (n: number) => (n === 1 ? '1 sorteada' : `${n} sorteadas`)

export function Sorteios({ op, grupoId }: { op: Operador; grupoId: string }) {
  const hoje = hojeEmSaoPaulo()
  const [aviso, setAviso] = useState<string | null>(null)
  const [erro, setErro] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [editando, setEditando] = useState<number | null>(null)
  const [quantidade, setQuantidade] = useState('')
  const [motivo, setMotivo] = useState('')
  const [refazendo, setRefazendo] = useState(false)
  const [dataDoSorteio, setDataDoSorteio] = useState(hoje)

  const doGrupo = useMemo(() => op.membros.filter((m) => m.grupo_id === grupoId), [op.membros, grupoId])
  const linhas = op.calendarios.filter((c) => c.grupo_id === grupoId).sort((a, b) => a.mes - b.mes)
  const calendario = linhas.length === 12 ? linhas.map((l) => l.quantidade) : null
  const feitos = op.sorteios.filter((s) => s.grupo_id === grupoId)
  const mesesFeitos = feitos.length
  const proximo = linhas.find((l) => l.mes === mesesFeitos + 1 && l.mes <= ULTIMO_MES_COM_SORTEIO)
  const conferido = Boolean(proximo?.conferido_em)
  const diaPrevisto = proximo?.data_prevista ?? hoje
  const conferenciaAbre = vencimentoDoMes(diaPrevisto)

  // Mesma conta do servidor: quem já saiu mais quem ainda pode sair.
  const aindaNaoSorteadas = doGrupo.filter((m) => !m.data_contemplacao && (m.status === 'ativo' || m.status === 'inadimplente')).length
  const tamanho = feitos.reduce((soma, s) => soma + quantos(s.sorteados), 0) + aindaNaoSorteadas
  const previsao = calendario ? previsaoDoGrupo(calendario, tamanho) : []

  // Vale a situação no dia do sorteio, como na conferência: quem não pagou o mês fica de fora.
  const resumo = useMemo(() => {
    const situacoes = situacoesPorMembro({ membros: doGrupo, pagamentos: op.pagamentos, calendarios: op.calendarios, hoje: maisTarde(hoje, diaPrevisto) })
    return resumirGrupo(doGrupo.map((m) => ({ ...m, mensalidade: situacoes.get(m.id) ?? 'aguardando_primeira' })))
  }, [doGrupo, op.pagamentos, op.calendarios, hoje, diaPrevisto])
  const aSortear = proximo ? quantidadeDoMes(proximo.mes, proximo.quantidade, resumo.concorrem) : 0

  async function executar(rota: string, corpo: unknown, sucesso: (dados: Record<string, unknown>) => string) {
    setOcupado(true)
    setAviso(null)
    const r = await op.chamar(rota, corpo)
    setOcupado(false)
    setErro(Boolean(r.erro))
    setAviso(r.erro ?? sucesso(r.dados))
    return r
  }

  async function salvarEdicao() {
    if (editando == null) return
    const r = await executar('/api/operador/calendario', { acao: 'editar', grupoId, mes: editando, quantidade: Number(quantidade), motivo }, () => 'Calendário atualizado. A mudança ficou registrada com o motivo.')
    if (!r.erro) setEditando(null)
  }

  async function refazer() {
    const r = await executar('/api/operador/calendario', { acao: 'refazer', grupoId, motivo }, () => 'Meses restantes redistribuídos.')
    if (!r.erro) setRefazendo(false)
  }

  function abrirEdicao(mes: number, atual: number) {
    setQuantidade(String(atual))
    setMotivo('')
    setAviso(null)
    setEditando(mes)
  }

  if (!calendario) {
    return (
      <p className="rounded-2xl border border-[#D9CCC5] bg-white p-5 text-[15px]">
        O calendário de sorteios nasce quando você inicia o grupo. Com pelo menos 12 integrantes, use "Iniciar grupo" na aba Grupos.
      </p>
    )
  }

  const concorremNoMes = editando != null ? tamanho - somar(calendario.slice(0, editando - 1)) : 0
  const ultimo = feitos[feitos.length - 1]
  const cotasDoUltimo = ultimo ? cotasDoSorteio(ultimo.sorteados, op) : []
  const textoCanal = ultimo
    ? textoDoCanal(mesDaData(linhas[ultimo.mes - 1]?.data_prevista ?? ultimo.data_sorteio), cotasDoUltimo, cotasDoUltimo.length, quantos(ultimo.elegiveis))
    : null
  const erroNoDialogo = erro && aviso ? <p role="alert" className="text-sm text-[#A52751]">{aviso}</p> : null

  return (
    <div className="space-y-4">
      {proximo && (
        <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="font-display text-[24px] font-normal">Sorteio de {mesDaData(diaPrevisto)}</CardTitle>
            <p className="text-sm text-[#6B5560]">Mês {proximo.mes} de 12, marcado para {formatarData(diaPrevisto)}.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {aindaNaoSorteadas === 0 ? (
              <p className="text-[15px]">Todas as integrantes já foram sorteadas.</p>
            ) : (
              <ol className="list-decimal space-y-5 pl-5 text-[15px] marker:text-[#6B5560]">
                <li className="space-y-1 pl-1">
                  <p className="font-medium">Veja quem pagou, na aba Pagamentos</p>
                  <p className="text-[#6B5560]">
                    Com a mensalidade de {mesDaData(diaPrevisto)} paga, {resumo.concorrem === 1 ? 'concorre 1' : `concorrem ${resumo.concorrem}`}. {resumo.emAtraso + resumo.aguardandoPrimeira > 0 && `Sem pagamento, ficam fora: ${resumo.emAtraso + resumo.aguardandoPrimeira}.`}
                  </p>
                </li>
                <li className="space-y-2 pl-1">
                  <p className="font-medium">Confirme a conferência</p>
                  {hoje < conferenciaAbre && <p className="text-[#6B5560]">Abre em {formatarData(conferenciaAbre)}, quando a mensalidade vence.</p>}
                  {conferido && <p className="text-[#6B5560]">Confirmada em {formatarData(proximo.conferido_em)}. Se um pagamento mudar depois disso, refaça antes de sortear.</p>}
                  <Button
                    variant="outline"
                    disabled={ocupado || hoje < conferenciaAbre}
                    onClick={() => void executar('/api/operador/calendario', { acao: 'conferir', grupoId }, (dados) => `Conferência confirmada: ${quantos(dados.elegiveis)} concorrem e ${quantos(dados.fora)} ficam fora. O sorteio está liberado.`)}
                  >
                    {conferido ? 'Refazer conferência' : 'Confirmar conferência'}
                  </Button>
                </li>
                <li className="space-y-2 pl-1">
                  <p className="font-medium">Faça o sorteio</p>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="data-sorteio">Data do sorteio</Label>
                      <Input id="data-sorteio" name="data-sorteio" type="date" className="h-11 text-base" min={conferenciaAbre} max={hoje} value={dataDoSorteio} onChange={(e) => setDataDoSorteio(e.target.value)} />
                    </div>
                    <Button
                      disabled={ocupado || !conferido || aSortear <= 0 || !dataDoSorteio}
                      onClick={() => void executar('/api/operador/sorteio', { grupoId, data: dataDoSorteio }, (dados) => `Sorteio registrado: ${sorteadas(quantos(dados.sorteados))}. Veja quem saiu em Integrantes, no filtro Sorteadas.`)}
                    >
                      {proximo.mes === ULTIMO_MES_COM_SORTEIO ? `Sortear todas as ${aSortear} que faltam` : `Sortear ${aSortear}`}
                    </Button>
                  </div>
                </li>
              </ol>
            )}
          </CardContent>
        </Card>
      )}

      {aviso && <p role={erro ? 'alert' : 'status'} className="rounded-2xl border border-[#D9CCC5] bg-white p-4 text-[15px]">{aviso}</p>}

      {textoCanal && (
        <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
          <CardHeader><CardTitle className="font-display text-[24px] font-normal">Texto para o Canal</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <pre className="whitespace-pre-wrap rounded-xl bg-[#F7F2EF] p-3 font-sans text-[15px]">{textoCanal}</pre>
            <Button variant="outline" size="sm" onClick={() => void copiar(textoCanal, 'Texto copiado.')}>Copiar texto</Button>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className="font-display text-[24px] font-normal">Calendário do grupo</CardTitle>
          {aindaNaoSorteadas > 0 && mesesFeitos < ULTIMO_MES_COM_SORTEIO && (
            <Button variant="outline" size="sm" onClick={() => { setMotivo(''); setAviso(null); setRefazendo(true) }}>Redistribuir meses restantes</Button>
          )}
        </CardHeader>
        <CardContent>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {previsao.map((p) => {
              const linha = linhas[p.mes - 1]
              const feito = p.mes <= mesesFeitos
              const temSorteio = p.mes <= ULTIMO_MES_COM_SORTEIO && (feito || p.concorrem > 0)
              const podeMudar = !feito && temSorteio && p.mes < ULTIMO_MES_COM_SORTEIO
              return (
                <li key={p.mes} aria-current={p.mes === proximo?.mes ? 'step' : undefined} className={`rounded-xl border p-3 ${p.mes === proximo?.mes ? 'border-[#A52751] bg-[#F2C9D6]/30' : 'border-[#E4D9D3]'}`}>
                  <div className="flex items-baseline justify-between">
                    <p className="font-medium first-letter:uppercase">{linha?.data_prevista ? mesDaData(linha.data_prevista) : `Mês ${p.mes}`}</p>
                    <p className="text-[13px] text-[#6B5560]">mês {p.mes}</p>
                  </div>
                  <p className="text-[15px]">{p.mes === 12 ? 'Última mensalidade, sem sorteio.' : temSorteio ? sorteadas(p.sorteadas) : 'Sem sorteio: todas já saíram.'}</p>
                  {temSorteio && <p className="text-[13px] text-[#6B5560]">{feito ? `Feito em ${formatarData(feitos[p.mes - 1]?.data_sorteio)}` : `Chance de ${chanceDoProximoSorteio(p.sorteadas, p.concorrem)}, com ${p.concorrem} concorrendo`}</p>}
                  {podeMudar && <Button size="sm" variant="ghost" className="mt-1 px-0 text-[#A52751]" aria-label={`Mudar a quantidade do mês ${p.mes}`} onClick={() => abrirEdicao(p.mes, p.sorteadas)}>Mudar quantidade</Button>}
                </li>
              )
            })}
          </ol>
        </CardContent>
      </Card>

      <Dialog open={editando != null} onOpenChange={(aberto) => !aberto && setEditando(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain">
          <DialogHeader>
            <DialogTitle>Mudar o sorteio do mês {editando}</DialogTitle>
            <DialogDescription>Os meses seguintes se ajustam para todas serem sorteadas até o mês 11. A mudança fica registrada com o motivo.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="qtd">Quantas sorteadas</Label>
              <Input id="qtd" name="quantidade" type="number" inputMode="numeric" className="h-11 text-base" min={1} max={concorremNoMes} value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
              <p className="text-sm text-[#6B5560]">Concorrem {concorremNoMes}. Chance real de cada uma: {chanceDoProximoSorteio(Number(quantidade), concorremNoMes)}.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="motivo">Motivo</Label>
              <Textarea id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: decidi sortear 6 em junho." />
            </div>
            <p className="text-sm text-[#6B5560]">Avise o grupo antes do sorteio: a chance que elas viram no site muda.</p>
            {erroNoDialogo}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditando(null)}>Cancelar</Button>
            <Button disabled={ocupado || motivo.trim().length < 5 || !(Number(quantidade) >= 1)} onClick={() => void salvarEdicao()}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={refazendo} onOpenChange={setRefazendo}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Redistribuir meses restantes</DialogTitle>
            <DialogDescription>Reparte quem ainda concorre entre os meses que faltam, até o mês 11. Meses já sorteados não mudam.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo-refazer">Motivo</Label>
            <Textarea id="motivo-refazer" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: duas integrantes saíram do grupo." />
            {erroNoDialogo}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRefazendo(false)}>Cancelar</Button>
            <Button disabled={ocupado || motivo.trim().length < 5} onClick={() => void refazer()}>Redistribuir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
