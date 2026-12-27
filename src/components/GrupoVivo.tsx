import { GROUP_SIZE } from '@/lib/plans'

/** O tamanho do grupo, um ponto por vaga. Não mostra vagas ocupadas: esse número só pode vir do banco. */
export function GrupoVivo() {
  return (
    <div className="grid items-center gap-8 rounded-[28px] bg-[#A52751] p-6 text-white md:grid-cols-2 md:p-10">
      <div>
        <h2 className="font-sans text-[28px] font-medium leading-tight tracking-tight md:text-[34px]">
          <span className="block text-[clamp(104px,28vw,168px)] leading-[0.85] tracking-[-0.05em] tabular-nums">{GROUP_SIZE}</span>
          <span className="mt-4 block">vagas. Só isso.</span>
        </h2>
        <p className="mt-2 text-[18px] text-[#F2C9D6]">Fechou o grupo, só no próximo.</p>
      </div>
      <div aria-hidden="true" className="grid grid-cols-10 gap-2 md:gap-3">
        {Array.from({ length: GROUP_SIZE }, (_, vaga) => (
          <span key={vaga} className="aspect-square rounded-full bg-[#F2C9D6]" />
        ))}
      </div>
    </div>
  )
}
