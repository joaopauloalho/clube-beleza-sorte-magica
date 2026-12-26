import { primeirosSorteiosPossiveis } from '../../src/lib/ciclo.js'
import { FILTRO_VAZIO, type FiltroDeContatos } from '../../src/lib/contatos.js'
import { hojeEmSaoPaulo } from '../../src/lib/datas.js'
import type { FiltroDaTela } from '../../src/lib/lista-operador.js'
import {
  ETAPAS,
  MOTIVOS_AGORA_NAO,
  normalizarInstagram,
  ORIGENS,
  type Etapa,
  type MotivoAgoraNao,
  type Origem,
} from '../../src/lib/lista-espera.js'
import { GRUPOS_PROCEDIMENTOS } from '../../src/lib/procedimentos.js'

export const FORMAS_DE_PAGAMENTO = ['dinheiro', 'pix_direto', 'cartao_presencial', 'outro'] as const
export type FormaDePagamento = (typeof FORMAS_DE_PAGAMENTO)[number]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }

function registro(corpo: unknown): Record<string, unknown> {
  return corpo && typeof corpo === 'object' && !Array.isArray(corpo) ? (corpo as Record<string, unknown>) : {}
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : ''
}

function chaveDe<T extends string>(opcoes: Record<T, string>, valor: unknown): T | null {
  return typeof valor === 'string' && Object.keys(opcoes).includes(valor) ? (valor as T) : null
}

function motivoValido(valor: unknown, oQue: string): Resultado<string> {
  const motivo = texto(valor)
  if (motivo.length < 5) return { ok: false, erro: `Diga o motivo ${oQue} (mínimo 5 letras).` }
  if (motivo.length > 300) return { ok: false, erro: 'O motivo passa de 300 caracteres.' }
  return { ok: true, valor: motivo }
}

export function ehUuid(valor: unknown): valor is string {
  return typeof valor === 'string' && UUID.test(valor)
}

/** Aceita AAAA-MM ou AAAA-MM-DD e devolve o primeiro dia do mês. */
export function competenciaDoMes(valor: unknown): string | null {
  const bruto = texto(valor)
  const m = /^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.exec(bruto)
  if (!m) return null
  return `${m[1]}-${m[2]}-01`
}

export interface PagamentoManual {
  membroId: string
  competencia: string
  valorCentavos: number
  forma: FormaDePagamento
  observacao: string | null
}

export function validarPagamentoManual(corpo: unknown): Resultado<PagamentoManual> {
  const c = registro(corpo)
  if (!ehUuid(c.membroId)) return { ok: false, erro: 'Escolha a integrante.' }
  const competencia = competenciaDoMes(c.competencia)
  if (!competencia) return { ok: false, erro: 'Informe o mês da mensalidade.' }
  const valor = typeof c.valorCentavos === 'number' ? c.valorCentavos : Number.NaN
  if (!Number.isInteger(valor) || valor <= 0 || valor > 1_000_000) return { ok: false, erro: 'Valor inválido.' }
  const forma = c.forma as FormaDePagamento
  if (!FORMAS_DE_PAGAMENTO.includes(forma)) return { ok: false, erro: 'Escolha como a mensalidade foi paga.' }
  const observacao = texto(c.observacao) || null
  if (forma === 'outro' && !observacao) return { ok: false, erro: 'Explique, em poucas palavras, como foi paga.' }
  if (observacao && observacao.length > 300) return { ok: false, erro: 'A observação passa de 300 caracteres.' }
  return { ok: true, valor: { membroId: c.membroId, competencia, valorCentavos: valor, forma, observacao } }
}

export interface Estorno {
  pagamentoId: string
  motivo: string
}

export function validarEstorno(corpo: unknown): Resultado<Estorno> {
  const c = registro(corpo)
  if (!ehUuid(c.pagamentoId)) return { ok: false, erro: 'Pagamento inválido.' }
  const motivo = motivoValido(c.motivo, 'do estorno')
  if (!motivo.ok) return motivo
  return { ok: true, valor: { pagamentoId: c.pagamentoId, motivo: motivo.valor } }
}

export type AcaoDoCalendario =
  | { acao: 'editar'; grupoId: string; mes: number; quantidade: number; motivo: string }
  | { acao: 'refazer'; grupoId: string; motivo: string }
  | { acao: 'conferir'; grupoId: string }

export function validarAcaoDoCalendario(corpo: unknown): Resultado<AcaoDoCalendario> {
  const c = registro(corpo)
  if (!ehUuid(c.grupoId)) return { ok: false, erro: 'Grupo inválido.' }
  const grupoId = c.grupoId
  if (c.acao === 'conferir') return { ok: true, valor: { acao: 'conferir', grupoId } }
  if (c.acao === 'editar' || c.acao === 'refazer') {
    const motivo = motivoValido(c.motivo, 'da mudança')
    if (!motivo.ok) return motivo
    if (c.acao === 'refazer') return { ok: true, valor: { acao: 'refazer', grupoId, motivo: motivo.valor } }
    const mes = typeof c.mes === 'number' ? c.mes : Number.NaN
    const quantidade = typeof c.quantidade === 'number' ? c.quantidade : Number.NaN
    if (!Number.isInteger(mes) || mes < 1 || mes > 11) return { ok: false, erro: 'Mês inválido.' }
    if (!Number.isInteger(quantidade) || quantidade < 0) return { ok: false, erro: 'Quantidade inválida.' }
    return { ok: true, valor: { acao: 'editar', grupoId, mes, quantidade, motivo: motivo.valor } }
  }
  return { ok: false, erro: 'Ação desconhecida.' }
}

const MENSAGENS: Record<string, string> = {
  grupo_inexistente: 'Grupo não encontrado.',
  calendario_invalido: 'O calendário enviado é inválido.',
  mes_12_sem_sorteio: 'O mês 12 não tem sorteio.',
  mes_ja_sorteado: 'Esse mês já foi sorteado e não pode mudar.',
  conta_nao_fecha: 'A conta não fecha: os meses que faltam precisam sortear exatamente as pessoas que ainda concorrem.',
  motivo_obrigatorio: 'Diga o motivo (mínimo 5 letras).',
  calendario_nao_definido: 'Este grupo ainda não começou. O calendário de sorteios é criado em "Iniciar grupo".',
  ciclo_encerrado: 'O ciclo de sorteios deste grupo acabou.',
  mes_sem_sorteio: 'Este mês não tem sorteio no calendário.',
  conferencia_pendente: 'Confirme a conferência dos pagamentos antes de sortear.',
  conferencia_cedo: 'A conferência abre no dia 5 do mês do sorteio, quando a mensalidade vence.',
  cobranca_nao_iniciada: 'Este grupo ainda não começou. Ninguém paga antes do início.',
  grupo_ja_aberto: 'Já existe um grupo com vagas abertas. Só um recebe adesões por vez.',
  grupo_ja_iniciado: 'Este grupo já começou.',
  grupo_pequeno: 'O grupo precisa de pelo menos 12 integrantes para começar.',
  data_do_sorteio_invalida: 'Escolha um primeiro sorteio que ainda não passou.',
  sem_elegiveis: 'Ninguém em dia para sortear.',
  quantidade_incorreta: 'A quantidade sorteada não bate com o calendário. Atualize a página e tente de novo.',
  sorteados_repetidos: 'A mesma pessoa apareceu duas vezes no sorteio. Tente de novo.',
  elegibilidade_mudou: 'Alguém mudou de situação depois da conferência. Refaça a conferência e sorteie de novo.',
  data_antes_do_vencimento: 'A data do sorteio não pode ser de antes do vencimento da mensalidade do mês.',
  membro_inexistente: 'Integrante não encontrada.',
  membro_cancelado: 'Essa integrante está cancelada.',
  ja_pago_na_competencia: 'Esse mês já está pago para essa integrante.',
  competencia_invalida: 'Informe o mês da mensalidade.',
  competencia_fora_do_ciclo: 'Esse mês não faz parte dos 12 meses deste grupo.',
  observacao_obrigatoria: 'Explique, em poucas palavras, como foi paga.',
  observacao_longa: 'A observação passa de 300 caracteres.',
  forma_invalida: 'Forma de pagamento inválida.',
  valor_invalido: 'Valor inválido.',
  pagamento_inexistente: 'Pagamento não encontrado.',
  so_pagamento_manual: 'Só dá para estornar pagamento lançado à mão. Pagamentos do Pix vêm do banco.',
  pagamento_nao_esta_pago: 'Esse pagamento não está como pago.',
  credito_inexistente: 'Crédito não encontrado.',
  ja_liberado: 'Esse crédito já está liberado.',
  credito_bloqueado_por_atraso: 'O crédito está bloqueado porque a mensalidade não está em dia.',
  uso_antes_do_sorteio: 'A data do procedimento é anterior ao sorteio.',
  restante_so_na_sexta_mensalidade: 'O primeiro procedimento já foi feito ou passou dos 60 dias. O restante abre com a 6ª mensalidade paga.',
  prazo_do_credito_vencido: 'O prazo para usar este crédito já terminou.',
  status_invalido: 'Esse crédito não pode ser liberado agora.',
  credito_nao_liberado: 'Libere o crédito antes de registrar um uso.',
  uso_individual: 'Neste plano o crédito é só da titular.',
  saldo_insuficiente: 'O valor passa do saldo. O saldo não pode ficar negativo.',
  procedimento_invalido: 'Escolha um procedimento da lista.',
  data_invalida: 'Informe a data do procedimento.',
  data_futura: 'A data não pode ser no futuro.',
  usado_por_invalido: 'O nome de quem usou precisa ter entre 2 e 80 letras.',
  uso_inexistente: 'Uso não encontrado.',
  uso_ja_estornado: 'Esse uso já foi estornado.',
  grupo_com_integrantes: 'Não dá para apagar um grupo que tem integrantes.',
  nome_invalido: 'O nome precisa ter entre 2 e 80 letras.',
  ator_obrigatorio: 'Não foi possível identificar quem fez a ação.',
  contato_inexistente: 'Contato não encontrado.',
  etapa_invalida: 'Escolha a etapa.',
  motivo_do_agora_nao: 'Escolha o motivo do "agora não".',
  origem_invalida: 'Escolha a origem.',
  instagram_invalido: 'Confira o @ do Instagram ou deixe em branco.',
  anotacao_longa: 'A observação passa de 1.000 caracteres.',
}

const PROCEDIMENTOS = new Set(GRUPOS_PROCEDIMENTOS.flatMap((grupo) => grupo.itens.map((item) => item.id)))

const FILTROS: readonly FiltroDaTela[] = ['todas', 'em_dia', 'atraso', 'sorteadas', 'canceladas']

export function dataIso(valor: unknown): string | null {
  const bruto = texto(valor)
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bruto)
  if (!partes) return null
  const ano = Number(partes[1])
  const mes = Number(partes[2])
  const dia = Number(partes[3])
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return null
  return bruto
}

export function validarLiberarCredito(corpo: unknown): Resultado<{ creditoId: string }> {
  const c = registro(corpo)
  if (!ehUuid(c.creditoId)) return { ok: false, erro: 'Crédito inválido.' }
  return { ok: true, valor: { creditoId: c.creditoId } }
}

export interface UsoDeCredito {
  creditoId: string
  procedimentoId: string
  valorCentavos: number
  data: string
  observacao: string | null
  usadoPor: string | null
}

export function validarUsoCredito(corpo: unknown): Resultado<UsoDeCredito> {
  const c = registro(corpo)
  if (!ehUuid(c.creditoId)) return { ok: false, erro: 'Crédito inválido.' }
  const procedimentoId = texto(c.procedimentoId)
  if (!PROCEDIMENTOS.has(procedimentoId)) return { ok: false, erro: 'Escolha um procedimento da lista.' }
  const valor = typeof c.valorCentavos === 'number' ? c.valorCentavos : Number.NaN
  if (!Number.isInteger(valor) || valor <= 0 || valor > 10_000_000) return { ok: false, erro: 'Valor inválido.' }
  const data = dataIso(c.data)
  if (!data) return { ok: false, erro: 'Informe a data do procedimento.' }
  if (data > hojeEmSaoPaulo()) return { ok: false, erro: 'A data não pode ser no futuro.' }
  const observacao = texto(c.observacao) || null
  if (observacao && observacao.length > 300) return { ok: false, erro: 'A observação passa de 300 caracteres.' }
  const usadoPor = texto(c.usadoPor) || null
  if (usadoPor && (usadoPor.length < 2 || usadoPor.length > 80)) {
    return { ok: false, erro: 'O nome de quem usou precisa ter entre 2 e 80 letras.' }
  }
  return { ok: true, valor: { creditoId: c.creditoId, procedimentoId, valorCentavos: valor, data, observacao, usadoPor } }
}

export interface EstornoDeUso {
  usoId: string
  motivo: string
}

export function validarEstornoDeUso(corpo: unknown): Resultado<EstornoDeUso> {
  const c = registro(corpo)
  if (!ehUuid(c.usoId)) return { ok: false, erro: 'Uso inválido.' }
  const motivo = motivoValido(c.motivo, 'do estorno')
  if (!motivo.ok) return motivo
  return { ok: true, valor: { usoId: c.usoId, motivo: motivo.valor } }
}

function nomeDeGrupo(valor: unknown): Resultado<string> {
  const nome = texto(valor)
  if (nome.length < 2 || nome.length > 80) return { ok: false, erro: 'O nome precisa ter entre 2 e 80 letras.' }
  return { ok: true, valor: nome }
}

/** O grupo não tem plano: Radiante e Suprema ficam juntos. */
export function validarCriarGrupo(corpo: unknown): Resultado<{ nome: string }> {
  const nome = nomeDeGrupo(registro(corpo).nome)
  if (!nome.ok) return nome
  return { ok: true, valor: { nome: nome.valor } }
}

export function validarIniciarGrupo(
  corpo: unknown,
  hoje: string = hojeEmSaoPaulo(),
): Resultado<{ grupoId: string; primeiroSorteio: string }> {
  const c = registro(corpo)
  if (!ehUuid(c.grupoId)) return { ok: false, erro: 'Grupo inválido.' }
  const primeiroSorteio = dataIso(c.primeiroSorteio)
  if (!primeiroSorteio || !primeirosSorteiosPossiveis(hoje).includes(primeiroSorteio)) {
    return { ok: false, erro: 'Escolha o mês do primeiro sorteio. A primeira mensalidade ainda não pode ter vencido.' }
  }
  return { ok: true, valor: { grupoId: c.grupoId, primeiroSorteio } }
}

export function validarCancelarReserva(corpo: unknown): Resultado<{ membroId: string; motivo: string }> {
  const c = registro(corpo)
  if (!ehUuid(c.membroId)) return { ok: false, erro: 'Escolha a integrante.' }
  const motivo = motivoValido(c.motivo, 'do cancelamento')
  if (!motivo.ok) return motivo
  return { ok: true, valor: { membroId: c.membroId, motivo: motivo.valor } }
}

export function validarRenomearGrupo(corpo: unknown): Resultado<{ grupoId: string; nome: string }> {
  const c = registro(corpo)
  if (!ehUuid(c.grupoId)) return { ok: false, erro: 'Grupo inválido.' }
  const nome = nomeDeGrupo(c.nome)
  if (!nome.ok) return nome
  return { ok: true, valor: { grupoId: c.grupoId, nome: nome.valor } }
}

export function validarExcluirGrupo(corpo: unknown): Resultado<{ grupoId: string; motivo: string }> {
  const c = registro(corpo)
  if (!ehUuid(c.grupoId)) return { ok: false, erro: 'Grupo inválido.' }
  const motivo = motivoValido(c.motivo, 'da exclusão')
  if (!motivo.ok) return motivo
  return { ok: true, valor: { grupoId: c.grupoId, motivo: motivo.valor } }
}

export interface FichaEditada {
  leadId: string
  etapa: Etapa
  motivo: MotivoAgoraNao | null
  observacoes: string | null
  ultimoContato: string | null
  instagram: string | null
  origem: Origem
}

export function validarFicha(corpo: unknown): Resultado<FichaEditada> {
  const c = registro(corpo)
  if (!ehUuid(c.leadId)) return { ok: false, erro: 'Contato inválido.' }
  const etapa = chaveDe<Etapa>(ETAPAS, c.etapa)
  if (!etapa) return { ok: false, erro: 'Escolha a etapa.' }
  const motivo = etapa === 'agora_nao' ? chaveDe<MotivoAgoraNao>(MOTIVOS_AGORA_NAO, c.motivo) : null
  if (etapa === 'agora_nao' && !motivo) return { ok: false, erro: 'Escolha o motivo do "agora não".' }
  const origem = chaveDe<Origem>(ORIGENS, c.origem)
  if (!origem) return { ok: false, erro: 'Escolha a origem.' }
  const instagram = normalizarInstagram(texto(c.instagram))
  if (instagram === undefined) return { ok: false, erro: 'Confira o @ do Instagram ou deixe em branco.' }
  const observacoes = texto(c.observacoes) || null
  if (observacoes && observacoes.length > 1000) return { ok: false, erro: 'A observação passa de 1.000 caracteres.' }
  const ultimoContato = texto(c.ultimoContato) ? dataIso(c.ultimoContato) : null
  if (texto(c.ultimoContato) && !ultimoContato) return { ok: false, erro: 'Confira a data do último contato.' }
  if (ultimoContato && ultimoContato > hojeEmSaoPaulo()) return { ok: false, erro: 'A data não pode ser no futuro.' }
  return { ok: true, valor: { leadId: c.leadId, etapa, motivo, observacoes, ultimoContato, instagram, origem } }
}

export type PedidoDePlanilha =
  | { tipo: 'contatos'; filtro: FiltroDeContatos }
  | { tipo: 'integrantes'; grupoId: string; filtro: FiltroDaTela; busca: string }

export function validarPlanilha(corpo: unknown): Resultado<PedidoDePlanilha> {
  const c = registro(corpo)
  const busca = texto(c.busca).slice(0, 80)
  if (c.tipo === 'integrantes') {
    if (!ehUuid(c.grupoId)) return { ok: false, erro: 'Escolha o grupo.' }
    const filtro = FILTROS.includes(c.filtro as FiltroDaTela) ? (c.filtro as FiltroDaTela) : 'todas'
    return { ok: true, valor: { tipo: 'integrantes', grupoId: c.grupoId, filtro, busca } }
  }
  if (c.tipo === 'contatos') {
    const etapa = chaveDe<Etapa>(ETAPAS, c.etapa) ?? FILTRO_VAZIO.etapa
    const origem = c.origem === 'sem_origem' ? 'sem_origem' : (chaveDe<Origem>(ORIGENS, c.origem) ?? FILTRO_VAZIO.origem)
    return { ok: true, valor: { tipo: 'contatos', filtro: { etapa, origem, busca } } }
  }
  return { ok: false, erro: 'Escolha a planilha da lista de espera ou a de integrantes.' }
}

/** Traduz o código que o banco devolve (raise exception 'codigo') para uma frase para a Giulia. */
export function mensagemDoBanco(mensagem: string | null | undefined): string {
  const codigo = (mensagem ?? '').replace(/^.*?(\b[a-z0-9_]+)\s*$/i, '$1').trim()
  return MENSAGENS[codigo] ?? 'Não foi possível concluir. Tente de novo.'
}
