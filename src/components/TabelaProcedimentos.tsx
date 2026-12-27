import { formatarReais } from '@/lib/format'
import type { PlanoPublico } from '@/lib/planos-publicos'
import { fraseEconomia, precoNoPlano, procedimentosEmDestaque } from '@/lib/procedimentos'

const TOM = {
  radiante: { topo: 'bg-[#F7F2EF] text-[#2A1420]', fundo: '', economia: 'text-[#6B5560]' },
  suprema: { topo: 'bg-[#A52751] text-white', fundo: 'bg-[#F2C9D6]/45', economia: 'text-[#8B1F44]' },
} as const

/** No celular os centavos zerados saem: com eles, dois preços acima de R$ 1.000 não cabem lado a lado. */
function Preco({ valor }: { valor: number }) {
  const [reais, centavos] = formatarReais(valor).split(',')
  return <>{reais}<span className={centavos === '00' ? 'hidden sm:inline' : undefined}>,{centavos}</span></>
}

/** Preço de tabela e preço de membro. A mesma tabela serve no celular, sem rolagem para o lado. */
export function TabelaProcedimentos({ planos }: { planos: readonly PlanoPublico[] }) {
  // Do desconto menor para o maior: o preço cai da esquerda para a direita.
  const colunas = [...planos].sort((a, b) => a.desconto - b.desconto)

  return (
    <div className="overflow-hidden rounded-[28px] border border-[#E4D9D3] bg-white">
      <table className="w-full table-fixed text-left">
        <caption className="sr-only">Preço de tabela e preço de membro em cada plano</caption>
        <colgroup>
          <col />
          {colunas.map((plano) => <col key={plano.slug} className="w-[26%]" />)}
        </colgroup>
        <thead className="text-[15px] align-bottom">
          <tr>
            <th scope="col" className="py-4 pl-4 pr-1 font-medium text-[#6B5560] sm:pl-6 sm:pr-2">Procedimento</th>
            {colunas.map((plano) => (
              <th key={plano.slug} scope="col" className={`py-4 pr-2 text-right font-medium sm:px-6 sm:py-6 ${TOM[plano.slug].topo}`}>
                {plano.nomeCurto}
                <span className="mt-1 block text-[30px] leading-none tracking-tight tabular-nums sm:text-[64px]">{Math.round(plano.desconto * 100)}%</span>
                <span className="mt-1 block font-normal"><span className="hidden sm:inline">de </span>desconto</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {procedimentosEmDestaque().map((item) => (
            <tr key={item.id} className="border-t border-[#E4D9D3] align-top">
              <th scope="row" className="py-3.5 pl-4 pr-1 font-normal sm:pl-6 sm:pr-2">
                <span className="block hyphens-auto break-words text-[15px] font-medium leading-snug sm:text-[16px]">{item.nome}</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-[#6B5560]">Tabela: <s className="whitespace-nowrap tabular-nums"><Preco valor={item.tabela} /></s></span>
              </th>
              {colunas.map((plano) => {
                const preco = precoNoPlano(item, plano.slug)
                const economia = fraseEconomia(item.tabela, preco)
                return (
                  <td key={plano.slug} className={`py-3.5 pr-2 text-right sm:px-6 ${TOM[plano.slug].fundo}`}>
                    <span className="whitespace-nowrap text-[16px] font-medium tabular-nums sm:text-[20px]"><Preco valor={preco} /></span>
                    {economia && <span className={`mt-0.5 hidden text-[14px] leading-snug sm:block ${TOM[plano.slug].economia}`}>{economia}</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
