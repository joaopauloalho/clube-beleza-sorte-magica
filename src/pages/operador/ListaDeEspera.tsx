import { useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { SelectNativo } from '@/components/SelectNativo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { contarPorEtapa, filtrarContatos, FILTRO_VAZIO, rotuloEtapa, rotuloOrigem, type Contato, type FiltroDeContatos } from '@/lib/contatos'
import { hojeEmSaoPaulo } from '@/lib/datas'
import { formatarData } from '@/lib/format'
import { ETAPAS, MOTIVOS_AGORA_NAO, ORIGENS, type Etapa, type MotivoAgoraNao, type Origem } from '@/lib/lista-espera'
import { linkWhatsapp, mensagemDaLista } from '@/lib/operador-resumo'
import { copiar } from './copiar'
import type { Operador } from './useOperador'

const POR_VEZ = 50
const etapas = Object.entries(ETAPAS) as [Etapa, string][]
const origens = Object.entries(ORIGENS) as [Origem, string][]
const motivos = Object.entries(MOTIVOS_AGORA_NAO) as [MotivoAgoraNao, string][]

interface Rascunho {
  etapa: Etapa
  motivo: MotivoAgoraNao | null
  observacoes: string
  ultimoContato: string | null
  instagram: string
  origem: Origem
}

/** Cadastro antigo não tem origem registrada. Ele veio do site. */
function rascunhoDe(contato: Contato): Rascunho {
  return {
    etapa: contato.etapa,
    motivo: contato.motivo,
    observacoes: contato.observacoes,
    ultimoContato: contato.ultimoContato,
    instagram: contato.instagram ?? '',
    origem: contato.origem ?? 'site',
  }
}

export function ListaDeEspera({ op }: { op: Operador }) {
  const [filtro, setFiltro] = useState<FiltroDeContatos>(FILTRO_VAZIO)
  const [visiveis, setVisiveis] = useState(POR_VEZ)
  const [aberta, setAberta] = useState<{ leadId: string; etapa: Etapa } | null>(null)
  const [salvando, setSalvando] = useState<string | null>(null)
  const [falha, setFalha] = useState<{ leadId: string; texto: string } | null>(null)
  const [baixando, setBaixando] = useState(false)

  const semEtapa = useMemo(() => filtrarContatos(op.contatos, { ...filtro, etapa: 'todas' }), [op.contatos, filtro])
  const contagem = contarPorEtapa(semEtapa)
  const linhas = filtro.etapa === 'todas' ? semEtapa : semEtapa.filter((contato) => contato.etapa === filtro.etapa)
  const vagasAbertas = op.grupos.some((grupo) => grupo.status === 'aberto')
  const linkDaAdesao = vagasAbertas ? `${window.location.origin}/adesao` : null

  function filtrar(parcial: Partial<FiltroDeContatos>) {
    setFiltro((atual) => ({ ...atual, ...parcial }))
    setVisiveis(POR_VEZ)
  }

  async function salvar(contato: Contato, mudancas: Partial<Rascunho>, sucesso: string) {
    setSalvando(contato.leadId)
    setFalha(null)
    const resposta = await op.chamar('/api/operador/contatos', { leadId: contato.leadId, ...rascunhoDe(contato), ...mudancas })
    setSalvando(null)
    if (resposta.erro) {
      setFalha({ leadId: contato.leadId, texto: resposta.erro })
      return
    }
    setAberta(null)
    toast.success(sucesso)
  }

  /** "Agora não" pede o motivo, então abre a ficha em vez de salvar direto. */
  function mudarEtapa(contato: Contato, etapa: Etapa) {
    if (etapa === 'agora_nao') {
      setAberta({ leadId: contato.leadId, etapa })
      return
    }
    void salvar(contato, { etapa, motivo: null }, `${contato.nome}: ${ETAPAS[etapa]}.`)
  }

  function faleiHoje(contato: Contato) {
    const etapa = contato.etapa === 'na_lista' ? 'conversando' : contato.etapa
    void salvar(contato, { ultimoContato: hojeEmSaoPaulo(), etapa }, `${contato.nome}: conversa de hoje registrada.`)
  }

  async function baixar() {
    setBaixando(true)
    const resposta = await op.baixarCsv({ tipo: 'contatos', ...filtro })
    setBaixando(false)
    if (resposta.erro) toast.error(resposta.erro)
  }

  return (
    <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
      <CardHeader className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="font-serif text-[24px] font-normal">Lista de espera</CardTitle>
          <Button type="button" size="sm" variant="outline" disabled={baixando || linhas.length === 0} onClick={() => void baixar()}>
            {baixando ? 'Baixando…' : 'Baixar planilha'}
          </Button>
        </div>

        <LinksParaDivulgar />

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por etapa">
          <Button type="button" size="sm" variant={filtro.etapa === 'todas' ? 'default' : 'outline'} aria-pressed={filtro.etapa === 'todas'} onClick={() => filtrar({ etapa: 'todas' })}>
            Todas <span className="tabular-nums">{semEtapa.length}</span>
          </Button>
          {etapas.map(([etapa, rotulo]) => (
            <Button key={etapa} type="button" size="sm" variant={filtro.etapa === etapa ? 'default' : 'outline'} aria-pressed={filtro.etapa === etapa} onClick={() => filtrar({ etapa })}>
              {rotulo} <span className="tabular-nums">{contagem[etapa]}</span>
            </Button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
          <Input aria-label="Buscar por nome, @ ou telefone" name="busca" type="search" autoComplete="off" className="h-11 text-base" maxLength={80} placeholder="Buscar por nome, @ ou telefone" value={filtro.busca} onChange={(evento) => filtrar({ busca: evento.target.value })} />
          <SelectNativo aria-label="Filtrar por origem" name="origem" value={filtro.origem} onChange={(evento) => filtrar({ origem: evento.target.value as FiltroDeContatos['origem'] })}>
            <option value="todas">Todas as origens</option>
            {origens.map(([origem, rotulo]) => <option key={origem} value={origem}>{rotulo}</option>)}
            <option value="sem_origem">Sem origem</option>
          </SelectNativo>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {op.contatos.length === 0 ? (
          <p className="text-[15px] text-[#6B5560]">A lista está vazia. Divulgue um dos links acima: quem se cadastrar aparece aqui.</p>
        ) : linhas.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[15px] text-[#6B5560]">Ninguém com esses filtros.</p>
            <Button type="button" size="sm" variant="outline" onClick={() => filtrar(FILTRO_VAZIO)}>Limpar filtros</Button>
          </div>
        ) : (
          <ul className="divide-y divide-[#E4D9D3]">
            {linhas.slice(0, visiveis).map((contato) => {
              const ocupada = salvando === contato.leadId
              const comFicha = aberta?.leadId === contato.leadId
              const link = contato.saiuDaLista ? null : linkWhatsapp(contato.whatsapp, mensagemDaLista(contato.nome, contato.temVaga ? null : linkDaAdesao))
              return (
                <li key={contato.leadId} className="space-y-3 py-5 first:pt-0" aria-busy={ocupada}>
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-1">
                      <p className="break-words text-[17px] font-medium">{contato.nome}</p>
                      <p className="text-sm text-[#6B5560]">
                        {rotuloOrigem(contato.origem)} · entrou em {formatarData(contato.entrouEm)}
                        {contato.instagram && <> · <a className="underline underline-offset-4" href={`https://www.instagram.com/${contato.instagram}/`} target="_blank" rel="noreferrer">@{contato.instagram}</a></>}
                      </p>
                      <p className="text-sm text-[#6B5560]">{quandoFalaram(contato.ultimoContato)}</p>
                      {contato.etapa === 'agora_nao' && <p className="text-sm">{rotuloEtapa(contato)}</p>}
                      {contato.observacoes && <p className="line-clamp-3 whitespace-pre-line break-words text-[15px]">{contato.observacoes}</p>}
                      {contato.saiuDaLista
                        ? <p className="text-sm font-medium text-[#A52751]">Pediu para sair. Não mande mensagem.</p>
                        : !contato.autorizouWhatsapp && <p className="text-sm text-[#A52751]">Não há autorização de mensagem registrada.</p>}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:shrink-0 lg:justify-end">
                      <SelectNativo
                        aria-label={`Etapa de ${contato.nome}`}
                        className="sm:w-[150px]"
                        value={contato.etapa}
                        disabled={ocupada || contato.temVaga}
                        title={contato.temVaga ? 'Já tem vaga no grupo' : undefined}
                        onChange={(evento) => mudarEtapa(contato, evento.target.value as Etapa)}
                      >
                        {etapas.map(([etapa, rotulo]) => <option key={etapa} value={etapa}>{rotulo}</option>)}
                      </SelectNativo>
                      {link && <Button asChild size="sm" variant="outline"><a href={link} target="_blank" rel="noreferrer">WhatsApp</a></Button>}
                      {!contato.saiuDaLista && <Button type="button" size="sm" variant="outline" disabled={ocupada} aria-label={`Falei hoje com ${contato.nome}`} onClick={() => faleiHoje(contato)}>Falei hoje</Button>}
                      <Button type="button" size="sm" variant="outline" aria-label={`Ficha de ${contato.nome}`} aria-expanded={comFicha} aria-controls={`ficha-${contato.leadId}`} onClick={() => setAberta(comFicha ? null : { leadId: contato.leadId, etapa: contato.etapa })}>
                        {comFicha ? 'Fechar ficha' : 'Ficha'}
                      </Button>
                    </div>
                  </div>
                  {falha?.leadId === contato.leadId && <p role="alert" className="text-sm text-[#A52751]">{falha.texto}</p>}
                  {comFicha && (
                    <Ficha
                      key={aberta.etapa}
                      contato={contato}
                      etapaInicial={aberta.etapa}
                      ocupada={ocupada}
                      onSalvar={(rascunho) => void salvar(contato, rascunho, `Ficha de ${contato.nome} salva.`)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {linhas.length > visiveis && (
          <Button type="button" variant="outline" className="w-full" onClick={() => setVisiveis((atual) => atual + POR_VEZ)}>
            Mostrar mais {Math.min(POR_VEZ, linhas.length - visiveis)} de {linhas.length}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

function quandoFalaram(ultimoContato: string | null): string {
  if (!ultimoContato) return 'Ainda sem conversa'
  return ultimoContato === hojeEmSaoPaulo() ? 'Última conversa hoje' : `Última conversa em ${formatarData(ultimoContato)}`
}

function Ficha({ contato, etapaInicial, ocupada, onSalvar }: {
  contato: Contato
  etapaInicial: Etapa
  ocupada: boolean
  onSalvar: (rascunho: Rascunho) => void
}) {
  const [rascunho, setRascunho] = useState<Rascunho>(() => ({ ...rascunhoDe(contato), etapa: etapaInicial }))
  const id = (campo: string) => `${campo}-${contato.leadId}`
  const mudar = (parcial: Partial<Rascunho>) => setRascunho((atual) => ({ ...atual, ...parcial }))

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    onSalvar(rascunho.etapa === 'agora_nao' ? rascunho : { ...rascunho, motivo: null })
  }

  return (
    <form id={`ficha-${contato.leadId}`} className="grid gap-4 rounded-2xl bg-[#F7F2EF] p-4 sm:grid-cols-2" onSubmit={enviar}>
      <div className="space-y-2">
        <Label htmlFor={id('etapa')}>Etapa</Label>
        <SelectNativo id={id('etapa')} name="etapa" value={rascunho.etapa} disabled={contato.temVaga} onChange={(evento) => mudar({ etapa: evento.target.value as Etapa })}>
          {etapas.map(([etapa, rotulo]) => <option key={etapa} value={etapa}>{rotulo}</option>)}
        </SelectNativo>
        {contato.temVaga && <p className="text-sm text-[#6B5560]">Já tem vaga no grupo, então a etapa fica em Assinou.</p>}
      </div>
      {rascunho.etapa === 'agora_nao' && (
        <div className="space-y-2">
          <Label htmlFor={id('motivo')}>Motivo do "agora não"</Label>
          <SelectNativo id={id('motivo')} name="motivo" required autoFocus value={rascunho.motivo ?? ''} onChange={(evento) => mudar({ motivo: (evento.target.value || null) as MotivoAgoraNao | null })}>
            <option value="">Escolha</option>
            {motivos.map(([motivo, rotulo]) => <option key={motivo} value={motivo}>{rotulo}</option>)}
          </SelectNativo>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor={id('contato')}>Última conversa</Label>
        <Input id={id('contato')} name="ultimo-contato" type="date" className="h-11 bg-white text-base" max={hojeEmSaoPaulo()} value={rascunho.ultimoContato ?? ''} onChange={(evento) => mudar({ ultimoContato: evento.target.value || null })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={id('instagram')}>Instagram</Label>
        <Input id={id('instagram')} name="instagram" className="h-11 bg-white text-base" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="@nome" value={rascunho.instagram} onChange={(evento) => mudar({ instagram: evento.target.value })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={id('origem')}>Origem</Label>
        <SelectNativo id={id('origem')} name="origem" value={rascunho.origem} onChange={(evento) => mudar({ origem: evento.target.value as Origem })}>
          {origens.map(([origem, rotulo]) => <option key={origem} value={origem}>{rotulo}</option>)}
        </SelectNativo>
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={id('obs')}>Observações</Label>
        <Textarea id={id('obs')} name="observacoes" className="bg-white" maxLength={1000} value={rascunho.observacoes} onChange={(evento) => mudar({ observacoes: evento.target.value })} />
        <p className="text-sm text-[#6B5560]">Só o painel mostra. Não anote dado de saúde aqui.</p>
      </div>
      <Button type="submit" className="sm:col-span-2 sm:justify-self-start" disabled={ocupada}>{ocupada ? 'Salvando…' : 'Salvar ficha'}</Button>
    </form>
  )
}

function LinksParaDivulgar() {
  return (
    <details className="rounded-2xl bg-[#F7F2EF] px-4">
      <summary className="cursor-pointer py-3 text-[15px] font-medium">Links para divulgar</summary>
      <div className="space-y-3 pb-4">
        <p className="text-sm text-[#6B5560]">Cada link já marca de onde a pessoa veio. Use o do sorteio no direct automático.</p>
        <ul className="space-y-2">
          {origens.filter(([origem]) => origem !== 'site').map(([origem, rotulo]) => {
            const link = `${window.location.origin}/lista-espera?origem=${origem}`
            return (
              <li key={origem} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium">{rotulo}</p>
                  <p className="select-all break-all text-sm text-[#6B5560]">{link}</p>
                </div>
                <Button type="button" size="sm" variant="outline" aria-label={`Copiar link: ${rotulo}`} onClick={() => void copiar(link, 'Link copiado.')}>Copiar</Button>
              </li>
            )
          })}
        </ul>
      </div>
    </details>
  )
}
