import { useState } from 'react'
import { SelectNativo } from '@/components/SelectNativo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { calendarioPadrao, TAMANHO_MINIMO_DO_GRUPO } from '@/lib/calendarioDoGrupo'
import { datasDoCiclo, primeirosSorteiosPossiveis } from '@/lib/ciclo'
import { hojeEmSaoPaulo } from '@/lib/datas'
import { formatarData } from '@/lib/format'
import { rotuloMesDoCiclo, rotuloStatusGrupo } from '@/lib/lista-operador'
import { mesPorExtenso, numeroDaVaga } from '@/lib/operador-resumo'
import { GROUP_SIZE } from '@/lib/plans'
import { um, type GrupoLinha, type Membro, type Operador } from './useOperador'

/** "20 Suprema, 12 Radiante" */
function porPlano(integrantes: readonly Membro[]): string {
  const contagem = new Map<string, number>()
  for (const membro of integrantes) {
    const plano = (um(membro.planos)?.nome ?? 'Sem plano').replace(/^Beleza /, '')
    contagem.set(plano, (contagem.get(plano) ?? 0) + 1)
  }
  return [...contagem].map(([plano, quantas]) => `${quantas} ${plano}`).join(', ')
}

export function Grupos({ op, onAbrirCalendario }: { op: Operador; onAbrirCalendario: (grupoId: string) => void }) {
  const [aviso, setAviso] = useState<string | null>(null)
  const [erro, setErro] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [criando, setCriando] = useState(false)
  const [nome, setNome] = useState('')
  const [iniciando, setIniciando] = useState<GrupoLinha | null>(null)
  const [renomeando, setRenomeando] = useState<GrupoLinha | null>(null)
  const [novoNome, setNovoNome] = useState('')
  const [excluindo, setExcluindo] = useState<GrupoLinha | null>(null)
  const [motivo, setMotivo] = useState('')
  const [abertos, setAbertos] = useState<Record<string, boolean>>({})

  const comVagas = op.grupos.find((grupo) => grupo.status === 'aberto')

  async function executar(corpo: unknown, sucesso: string) {
    setOcupado(true)
    setAviso(null)
    const resposta = await op.chamar('/api/operador/grupos', corpo)
    setOcupado(false)
    setErro(Boolean(resposta.erro))
    setAviso(resposta.erro ?? sucesso)
    return resposta
  }

  async function criar() {
    const resposta = await executar({ acao: 'criar', nome }, 'Vagas abertas. O site já recebe reservas.')
    if (!resposta.erro) setCriando(false)
  }

  async function iniciar(primeiroSorteio: string) {
    if (!iniciando) return
    const resposta = await executar(
      { acao: 'iniciar', grupoId: iniciando.id, primeiroSorteio },
      `${iniciando.nome} começou. O primeiro sorteio é em ${formatarData(primeiroSorteio)}.`,
    )
    if (!resposta.erro) setIniciando(null)
  }

  async function renomear() {
    if (!renomeando) return
    const resposta = await executar({ acao: 'renomear', grupoId: renomeando.id, nome: novoNome }, 'Nome atualizado.')
    if (!resposta.erro) setRenomeando(null)
  }

  async function excluir() {
    if (!excluindo) return
    const resposta = await executar({ acao: 'excluir', grupoId: excluindo.id, motivo }, 'Grupo apagado.')
    if (!resposta.erro) { setExcluindo(null); setMotivo('') }
  }

  const erroNoDialogo = erro && aviso ? <p role="alert" className="text-sm text-[#A52751]">{aviso}</p> : null

  return (
    <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="font-display text-[24px] font-normal">Grupos</CardTitle>
        {!comVagas && <Button type="button" onClick={() => { setAviso(null); setNome(`Grupo ${op.grupos.length + 1}`); setCriando(true) }}>Abrir vagas</Button>}
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="max-w-[65ch] text-[15px] text-[#6B5560]">
          {comVagas
            ? `O site está recebendo reservas para ${comVagas.nome}. Quando você iniciar o grupo, as vagas fecham.`
            : 'As vagas estão fechadas e o site mostra só a lista de espera. Abra as vagas quando for a hora de vender.'}
        </p>
        {aviso && <p role={erro ? 'alert' : 'status'} className="rounded-xl bg-[#F7F2EF] p-3 text-[15px]">{aviso}</p>}
        <ul className="divide-y divide-[#E4D9D3]">
          {op.grupos.map((grupo) => {
            const doGrupo = op.membros.filter((membro) => membro.grupo_id === grupo.id)
            const integrantes = doGrupo.filter((membro) => membro.status !== 'cancelado')
            const total = grupo.total_vagas ?? GROUP_SIZE
            const comecou = Boolean(grupo.cobranca_iniciada_em)
            const faltam = TAMANHO_MINIMO_DO_GRUPO - integrantes.length
            const aberto = Boolean(abertos[grupo.id])
            return (
              <li key={grupo.id} className="space-y-3 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="break-words font-display text-[28px] leading-tight">{grupo.nome}</p>
                    <p className="mt-2 text-sm text-[#6B5560]">
                      {comecou ? `${integrantes.length} integrantes` : `${integrantes.length} de ${total} vagas`}
                      {integrantes.length > 0 && ` · ${porPlano(integrantes)}`} · {rotuloMesDoCiclo(grupo.ultimo_mes_sorteado, grupo.cobranca_iniciada_em)}
                    </p>
                    {!comecou && faltam > 0 && <p className="mt-1 text-sm text-[#6B5560]">Para começar, {faltam === 1 ? 'falta 1 integrante' : `faltam ${faltam} integrantes`} (mínimo {TAMANHO_MINIMO_DO_GRUPO}).</p>}
                  </div>
                  <Badge variant={grupo.status === 'aberto' ? 'default' : 'secondary'}>{rotuloStatusGrupo(grupo.status)}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!comecou && faltam <= 0 && <Button type="button" size="sm" onClick={() => { setAviso(null); setIniciando(grupo) }}>Iniciar grupo</Button>}
                  <Button type="button" size="sm" variant="outline" aria-expanded={aberto} aria-controls={`integrantes-${grupo.id}`} onClick={() => setAbertos((atual) => ({ ...atual, [grupo.id]: !atual[grupo.id] }))}>
                    {aberto ? 'Ocultar integrantes' : 'Ver integrantes'}
                  </Button>
                  {comecou && <Button type="button" size="sm" variant="outline" onClick={() => onAbrirCalendario(grupo.id)}>Calendário de sorteio</Button>}
                  <Button type="button" size="sm" variant="outline" aria-label={`Renomear ${grupo.nome}`} onClick={() => { setAviso(null); setNovoNome(grupo.nome); setRenomeando(grupo) }}>Renomear</Button>
                  {doGrupo.length === 0 && <Button type="button" size="sm" variant="outline" aria-label={`Apagar ${grupo.nome}`} onClick={() => { setAviso(null); setMotivo(''); setExcluindo(grupo) }}>Apagar</Button>}
                </div>
                {aberto && (
                  <ul id={`integrantes-${grupo.id}`} className="rounded-xl bg-[#F7F2EF] p-3">
                    {integrantes.length === 0 && <li className="text-sm text-[#6B5560]">Nenhuma integrante neste grupo.</li>}
                    {integrantes.map((membro) => (
                      <li key={membro.id} className="py-1 text-[15px]">{um(membro.leads)?.nome ?? '—'} · nº {numeroDaVaga(membro.cota)} · {um(membro.planos)?.nome ?? '—'}</li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </CardContent>

      <Dialog open={criando} onOpenChange={setCriando}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abrir vagas</DialogTitle>
            <DialogDescription>O site começa a receber reservas na hora: até {GROUP_SIZE} vagas, com Radiante e Suprema no mesmo grupo. Ninguém paga antes de você iniciar o grupo.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="nome-grupo">Nome do grupo</Label>
            <Input id="nome-grupo" name="nome" className="h-11 text-base" autoComplete="off" maxLength={80} value={nome} onChange={(evento) => setNome(evento.target.value)} />
            <p className="text-sm text-[#6B5560]">A integrante vê esse nome na área dela.</p>
          </div>
          {erroNoDialogo}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setCriando(false)}>Cancelar</Button>
            <Button type="button" disabled={ocupado || nome.trim().length < 2} onClick={() => void criar()}>Abrir vagas</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={iniciando != null} onOpenChange={(aberto) => !aberto && setIniciando(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain">
          {iniciando && (
            <Inicio
              nome={iniciando.nome}
              tamanho={op.membros.filter((membro) => membro.grupo_id === iniciando.id && membro.status !== 'cancelado').length}
              ocupado={ocupado}
              erro={erroNoDialogo}
              onCancelar={() => setIniciando(null)}
              onIniciar={(primeiroSorteio) => void iniciar(primeiroSorteio)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={renomeando != null} onOpenChange={(aberto) => !aberto && setRenomeando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renomear grupo</DialogTitle>
            <DialogDescription>O nome novo aparece para a integrante e no painel.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="novo-nome">Nome</Label>
            <Input id="novo-nome" name="nome" className="h-11 text-base" autoComplete="off" maxLength={80} value={novoNome} onChange={(evento) => setNovoNome(evento.target.value)} />
          </div>
          {erroNoDialogo}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setRenomeando(null)}>Cancelar</Button>
            <Button type="button" disabled={ocupado || novoNome.trim().length < 2} onClick={() => void renomear()}>Salvar nome</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={excluindo != null} onOpenChange={(aberto) => !aberto && setExcluindo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apagar grupo</DialogTitle>
            <DialogDescription>Só dá para apagar um grupo em que ninguém entrou. Se ele estava com vagas abertas, o site volta para a lista de espera.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo-grupo">Motivo</Label>
            <Textarea id="motivo-grupo" value={motivo} onChange={(evento) => setMotivo(evento.target.value)} />
          </div>
          {erroNoDialogo}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setExcluindo(null)}>Cancelar</Button>
            <Button type="button" disabled={ocupado || motivo.trim().length < 5} onClick={() => void excluir()}>Apagar grupo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

/** O calendário aparece antes de confirmar: depois de iniciado, as datas não voltam atrás. */
function Inicio({ nome, tamanho, ocupado, erro, onCancelar, onIniciar }: {
  nome: string
  tamanho: number
  ocupado: boolean
  erro: React.ReactNode
  onCancelar: () => void
  onIniciar: (primeiroSorteio: string) => void
}) {
  const [opcoes] = useState(() => primeirosSorteiosPossiveis(hojeEmSaoPaulo()))
  const [primeiro, setPrimeiro] = useState(opcoes[0])
  const datas = datasDoCiclo(primeiro)
  const marcos: [string, string][] = [
    ['1ª mensalidade', datas.primeiraMensalidade],
    ['1º sorteio', datas.primeiroSorteio],
    ['Último sorteio', datas.ultimoSorteio],
    ['12ª mensalidade', datas.ultimaMensalidade],
    ['Uso do crédito até', datas.fimDoCredito],
  ]

  return (
    <>
      <DialogHeader>
        <DialogTitle>Iniciar {nome}</DialogTitle>
        <DialogDescription>Confira as datas. Ao iniciar, as vagas fecham, ninguém mais entra neste grupo e isso não pode ser desfeito.</DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="mes-inicial">Mês do primeiro sorteio</Label>
          <SelectNativo id="mes-inicial" name="mes-inicial" value={primeiro} onChange={(evento) => setPrimeiro(evento.target.value)}>
            {opcoes.map((data) => <option key={data} value={data}>{mesPorExtenso(data)}</option>)}
          </SelectNativo>
        </div>
        <dl className="divide-y divide-[#E4D9D3] rounded-2xl bg-[#F7F2EF] px-4">
          {marcos.map(([rotulo, data]) => (
            <div key={rotulo} className="flex justify-between gap-4 py-2 text-[15px]">
              <dt className="text-[#6B5560]">{rotulo}</dt>
              <dd className="font-medium tabular-nums">{formatarData(data)}</dd>
            </div>
          ))}
        </dl>
        <div className="space-y-2">
          <p className="text-[15px] font-medium">Sorteadas por mês, com {tamanho} integrantes</p>
          <ol className="grid grid-cols-6 gap-1 text-center text-sm">
            {calendarioPadrao(tamanho).map((quantidade, indice) => (
              <li key={indice} className="rounded-xl border border-[#E4D9D3] py-1.5">
                <span className="block text-[12px] text-[#6B5560]">mês {indice + 1}</span>
                <span className="font-medium tabular-nums">{quantidade}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      {erro}
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onCancelar}>Cancelar</Button>
        <Button type="button" disabled={ocupado} onClick={() => onIniciar(primeiro)}>{ocupado ? 'Iniciando…' : `Iniciar com ${tamanho} integrantes`}</Button>
      </DialogFooter>
    </>
  )
}
