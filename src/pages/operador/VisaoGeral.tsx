import { Card, CardContent } from '@/components/ui/card'
import { formatarData, formatarReais } from '@/lib/format'
import { chanceDoProximoSorteio, resumirGrupo } from '@/lib/operador-resumo'
import { GROUP_SIZE } from '@/lib/plans'
import { um, type Operador } from './useOperador'

function Numero({ rotulo, valor, nota }: { rotulo: string; valor: string | number; nota?: string }) {
  return (
    <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
      <CardContent className="space-y-1 p-5">
        <p className="text-sm text-[#6B5560]">{rotulo}</p>
        <p className="font-display text-[34px] leading-none text-[#2A1420]">{valor}</p>
        {nota && <p className="text-sm text-[#6B5560]">{nota}</p>}
      </CardContent>
    </Card>
  )
}

export function VisaoGeral({ op, grupoId }: { op: Operador; grupoId: string }) {
  const grupo = op.grupos.find((g) => g.id === grupoId)
  const comecou = Boolean(grupo?.cobranca_iniciada_em)
  const doGrupo = op.membros.filter((m) => m.grupo_id === grupoId)
  const r = resumirGrupo(doGrupo)
  const mensalidades = doGrupo
    .filter((m) => m.status !== 'cancelado')
    .reduce((soma, m) => soma + Number(um(m.planos)?.preco ?? 0), 0)
  const bloqueados = op.creditos.filter((c) => doGrupo.some((m) => m.id === c.membro_id && m.mensalidade !== 'em_dia')).length
  const proximo = op.calendarios.filter((c) => c.grupo_id === grupoId).sort((a, b) => a.mes - b.mes)
    .find((c) => !op.sorteios.some((s) => s.grupo_id === grupoId && s.mes === c.mes) && c.quantidade > 0)

  if (!comecou) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Numero rotulo="Vagas reservadas" valor={`${r.ocupadas} de ${grupo?.total_vagas ?? GROUP_SIZE}`} nota="Ninguém paga antes de o grupo começar." />
          <Numero rotulo="Mensalidades por mês" valor={formatarReais(mensalidades)} nota="Soma dos planos de quem já reservou." />
        </div>
        <p className="rounded-2xl border border-[#D9CCC5] bg-white p-5 text-[15px]">O calendário de sorteios nasce quando você inicia o grupo, na aba Grupos.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Numero rotulo="Integrantes" valor={r.ocupadas} nota={r.aguardandoPrimeira > 0 ? `${r.emDia} em dia, ${r.aguardandoPrimeira} aguardando a 1ª mensalidade` : `${r.emDia} em dia`} />
        <Numero rotulo="Em atraso" valor={r.emAtraso} nota="Ficam fora do sorteio até regularizar." />
        <Numero rotulo="Mensalidades por mês" valor={formatarReais(mensalidades)} nota="Soma dos planos do grupo." />
        <Numero rotulo="Créditos bloqueados" valor={bloqueados} nota="Sorteada sem mensalidade em dia." />
      </div>
      <Card className="rounded-2xl border-[#D9CCC5] bg-white shadow-none">
        <CardContent className="space-y-1 p-5">
          <p className="text-sm text-[#6B5560]">Próximo sorteio</p>
          {proximo ? (
            <p className="text-[17px]">
              Mês {proximo.mes}, dia {formatarData(proximo.data_prevista)}: {proximo.quantidade === 1 ? '1 sorteada' : `${proximo.quantidade} sorteadas`} entre {r.concorrem} em dia. Chance real de{' '}
              <strong>{chanceDoProximoSorteio(proximo.quantidade, r.concorrem)}</strong> para cada uma.
            </p>
          ) : (
            <p className="text-[17px]">Todos os sorteios deste grupo já foram feitos.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
