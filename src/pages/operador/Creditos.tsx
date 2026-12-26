import { useState } from 'react'
import { SelectNativo } from '@/components/SelectNativo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { hojeEmSaoPaulo } from '@/lib/datas'
import { centavosDeTexto, formatarData, formatarReais } from '@/lib/format'
import { numeroDaVaga } from '@/lib/operador-resumo'
import { getPlanBySlug } from '@/lib/plans'
import { GRUPOS_PROCEDIMENTOS, precoNoPlano, procedimentoPorId } from '@/lib/procedimentos'
import { fimDoCiclo, fraseDoCredito, permiteUso, situacaoDoCredito, type SituacaoDoCredito } from '@/lib/regra-credito'
import { divideCredito, saldoDoCredito } from '@/lib/saldo-credito'
import { um, type CreditoLinha, type Membro, type Operador } from './useOperador'

/** Em que ponto o crédito está em `data`. É a mesma conta que o banco faz ao registrar um uso. */
function situacaoEm(op: Operador, credito: CreditoLinha, membro: Membro, data: string): SituacaoDoCredito | null {
  const sorteio = op.sorteios.find((item) => item.grupo_id === membro.grupo_id && item.mes === credito.mes)
  if (!sorteio) return null
  return situacaoDoCredito({
    dataSorteio: sorteio.data_sorteio,
    fimDoCiclo: fimDoCiclo(op.calendarios.filter((linha) => linha.grupo_id === membro.grupo_id), { data: sorteio.data_sorteio, mes: sorteio.mes }),
    pagamentos: op.pagamentos.filter((pagamento) => pagamento.membro_id === membro.id),
    usos: op.usos.filter((uso) => uso.credito_id === credito.id),
    data,
  })
}

const paraCampo = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',')

export function Creditos({ op, grupoId }: { op: Operador; grupoId: string }) {
  const [aviso, setAviso] = useState<string | null>(null)
  const [erro, setErro] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [usoDe, setUsoDe] = useState<{ credito: CreditoLinha; membro: Membro } | null>(null)
  const [procedimentoId, setProcedimentoId] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(() => hojeEmSaoPaulo())
  const [observacao, setObservacao] = useState('')
  const [usadoPor, setUsadoPor] = useState('')
  const [estornando, setEstornando] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')

  const hoje = hojeEmSaoPaulo()
  const doGrupo = op.membros.filter((membro) => membro.grupo_id === grupoId)
  const creditos = op.creditos.filter((credito) => doGrupo.some((membro) => membro.id === credito.membro_id))

  async function executar(corpo: unknown, sucesso: string) {
    setOcupado(true)
    setAviso(null)
    const resposta = await op.chamar('/api/operador/credito', corpo)
    setOcupado(false)
    setErro(Boolean(resposta.erro))
    setAviso(resposta.erro ?? sucesso)
    return resposta
  }

  function abrirUso(credito: CreditoLinha, membro: Membro) {
    setUsoDe({ credito, membro })
    setProcedimentoId('')
    setValor('')
    setData(hoje)
    setObservacao('')
    setUsadoPor('')
    setErro(false)
    setAviso(null)
  }

  /** O crédito gasta o preço de membro. Se o saldo não cobre, o campo já vem com o saldo. */
  function escolherProcedimento(id: string) {
    setProcedimentoId(id)
    if (id && slugDoUso) setValor(paraCampo(Math.min(precoNoPlano(procedimentoPorId(id), slugDoUso) * 100, saldoDoUso)))
  }

  async function confirmarUso() {
    if (!usoDe) return
    const centavos = centavosDeTexto(valor)
    if (centavos == null) {
      setErro(true)
      setAviso('Informe o valor que sai do saldo.')
      return
    }
    const resposta = await executar({
      acao: 'usar',
      creditoId: usoDe.credito.id,
      procedimentoId,
      valorCentavos: centavos,
      data,
      observacao: observacao || null,
      usadoPor: usadoPor || null,
    }, 'Uso registrado. O saldo foi atualizado.')
    if (!resposta.erro) setUsoDe(null)
  }

  async function confirmarEstorno() {
    if (!estornando) return
    const resposta = await executar({ acao: 'estornar', usoId: estornando, motivo }, 'Uso estornado. O saldo voltou.')
    if (!resposta.erro) { setEstornando(null); setMotivo('') }
  }

  const planoDoUso = um(usoDe?.membro.planos)
  const slugDoUso = getPlanBySlug(planoDoUso?.slug)?.slug
  const podeDividir = divideCredito(planoDoUso?.slug, planoDoUso?.nome)
  const saldoDoUso = usoDe ? saldoDoCredito(usoDe.credito.valor_centavos, op.usos, usoDe.credito.id) : 0
  const naDataDoUso = usoDe && data ? situacaoEm(op, usoDe.credito, usoDe.membro, data) : null
  const foraDoPrazo = naDataDoUso != null && !permiteUso(naDataDoUso.fase)
  const precoDoUso = procedimentoId && slugDoUso ? precoNoPlano(procedimentoPorId(procedimentoId), slugDoUso) : null
  const erroNoDialogo = erro && aviso ? <p role="alert" className="text-sm text-[#A52751]">{aviso}</p> : null

  return (
    <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
      <CardHeader>
        <CardTitle className="font-display text-[24px] font-normal">Crédito das sorteadas</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {aviso && <p role={erro ? 'alert' : 'status'} className="rounded-xl bg-[#F7F2EF] p-3 text-[15px]">{aviso}</p>}
        {creditos.length === 0 && <p className="text-[15px] text-[#6B5560]">O crédito de cada sorteada aparece aqui depois do primeiro sorteio.</p>}
        <ul className="divide-y divide-[#E4D9D3]">
          {creditos.map((credito) => {
            const membro = doGrupo.find((item) => item.id === credito.membro_id) as Membro
            const nome = um(membro.leads)?.nome ?? 'Integrante'
            const plano = um(membro.planos)
            const bloqueado = membro.mensalidade !== 'em_dia'
            const saldo = saldoDoCredito(credito.valor_centavos, op.usos, credito.id)
            const usos = op.usos.filter((uso) => uso.credito_id === credito.id)
            const situacao = situacaoEm(op, credito, membro, hoje)
            const podeLiberar = credito.status === 'a_liberar' && !bloqueado
            // Fora do prazo, o botão continua para quem fez o procedimento a tempo e só registrou depois.
            const semDataPossivel = situacao?.fase === 'aguardando_sexta' && usos.some((uso) => uso.status === 'ativo')
            const podeUsar = credito.status === 'liberado' && !bloqueado && saldo > 0 && !semDataPossivel
            return (
              <li key={credito.id} className="space-y-3 py-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="break-words font-medium">{nome} <span className="text-[#6B5560]">· nº {numeroDaVaga(membro.cota)}</span></p>
                    <p className="font-display text-[32px] leading-none tabular-nums">{formatarReais(saldo / 100)}</p>
                    <p className="text-sm text-[#6B5560]">de {formatarReais(credito.valor_centavos / 100)} · {plano?.nome ?? '—'}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {podeLiberar && (
                      <Button type="button" disabled={ocupado} aria-label={`Liberar crédito de ${nome}`} onClick={() => void executar({ acao: 'liberar', creditoId: credito.id }, `Crédito de ${nome} liberado.`)}>Liberar</Button>
                    )}
                    {podeUsar && (
                      <Button type="button" variant="outline" disabled={ocupado} aria-label={`Registrar uso de ${nome}`} onClick={() => abrirUso(credito, membro)}>Registrar uso</Button>
                    )}
                  </div>
                </div>
                {bloqueado ? (
                  <p className="rounded-xl bg-[#F2C9D6]/40 p-3 text-sm text-[#8A1F43]">Bloqueado: a mensalidade não está em dia. O crédito volta quando ela regularizar. O prazo continua contando.</p>
                ) : (
                  situacao && saldo > 0 && <p className="text-[15px]">{fraseDoCredito(situacao)}</p>
                )}
                {usos.length > 0 && (
                  <ul className="space-y-2">
                    {usos.map((uso) => (
                      <li key={uso.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>
                          {formatarData(uso.data_uso)} · {uso.procedimento_nome}
                          {uso.usado_por ? ` · usado por ${uso.usado_por}` : ''}
                          {uso.observacao ? ` · ${uso.observacao}` : ''}
                        </span>
                        <span className="flex items-center gap-2">
                          {uso.status === 'estornado' ? <Badge variant="outline">Estornado</Badge> : <span>{formatarReais(uso.valor_centavos / 100)}</span>}
                          {uso.status === 'ativo' && (
                            <Button type="button" size="sm" variant="outline" aria-label={`Estornar uso de ${uso.procedimento_nome}`} onClick={() => { setMotivo(''); setErro(false); setAviso(null); setEstornando(uso.id) }}>Estornar</Button>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </CardContent>

      <Dialog open={usoDe != null} onOpenChange={(aberto) => !aberto && setUsoDe(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain">
          <DialogHeader>
            <DialogTitle>Registrar uso</DialogTitle>
            <DialogDescription>
              {um(usoDe?.membro.leads)?.nome}. Saldo de {formatarReais(saldoDoUso / 100)}. Registre depois que o procedimento for feito.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="procedimento">Procedimento</Label>
              <SelectNativo id="procedimento" name="procedimento" value={procedimentoId} onChange={(evento) => escolherProcedimento(evento.target.value)}>
                <option value="">Escolha</option>
                {GRUPOS_PROCEDIMENTOS.map((grupo) => (
                  <optgroup key={grupo.id} label={grupo.nome}>
                    {grupo.itens.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
                  </optgroup>
                ))}
              </SelectNativo>
            </div>
            <div className="space-y-2">
              <Label htmlFor="valor-uso">Valor que sai do saldo (R$)</Label>
              <Input id="valor-uso" name="valor" className="h-11 text-base tabular-nums" inputMode="decimal" autoComplete="off" placeholder="0,00" value={valor} onChange={(evento) => setValor(evento.target.value)} />
              {precoDoUso != null && (
                <p className="text-sm text-[#6B5560]">
                  Preço de membro: {formatarReais(precoDoUso)}.{precoDoUso * 100 > saldoDoUso && ` O saldo cobre ${formatarReais(saldoDoUso / 100)}.`}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="data-uso">Data do procedimento</Label>
              <Input id="data-uso" name="data" className="h-11 text-base" type="date" autoComplete="off" max={hoje} value={data} aria-describedby="prazo-do-uso" onChange={(evento) => setData(evento.target.value)} />
              {naDataDoUso && (
                <p id="prazo-do-uso" className={`text-sm ${foraDoPrazo ? 'text-[#A52751]' : 'text-[#6B5560]'}`}>
                  {foraDoPrazo && 'Nesta data o crédito não podia ser usado. '}{fraseDoCredito(naDataDoUso)}
                </p>
              )}
            </div>
            {podeDividir && (
              <div className="space-y-2">
                <Label htmlFor="usado-por">Usado por (opcional)</Label>
                <Input id="usado-por" name="usado-por" className="h-11 text-base" autoComplete="off" maxLength={80} value={usadoPor} onChange={(evento) => setUsadoPor(evento.target.value)} />
                <p className="text-sm text-[#6B5560]">No Suprema, o crédito pode ser dividido com outra pessoa. Em branco, foi a titular.</p>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="obs-uso">Observação (opcional)</Label>
              <Textarea id="obs-uso" value={observacao} onChange={(evento) => setObservacao(evento.target.value)} />
            </div>
            {erroNoDialogo}
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setUsoDe(null)}>Cancelar</Button>
            <Button type="button" disabled={ocupado || !procedimentoId || !data || foraDoPrazo} onClick={() => void confirmarUso()}>Registrar uso</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={estornando != null} onOpenChange={(aberto) => !aberto && setEstornando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Estornar uso</DialogTitle>
            <DialogDescription>O valor volta para o saldo. O histórico guarda o estorno.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo-uso">Motivo</Label>
            <Textarea id="motivo-uso" value={motivo} onChange={(evento) => setMotivo(evento.target.value)} />
            {erroNoDialogo}
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setEstornando(null)}>Cancelar</Button>
            <Button type="button" disabled={ocupado || motivo.trim().length < 5} onClick={() => void confirmarEstorno()}>Estornar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
