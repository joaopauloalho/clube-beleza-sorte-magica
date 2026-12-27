-- Crédito com um prazo só para o grupo: até 1 ano depois do primeiro sorteio.
-- O crédito inteiro pode ser usado a partir do dia do sorteio. Sai a espera pela 6ª mensalidade.
-- Só troca funções. Nenhum cadastro, crédito ou consentimento gravado muda.
-- Aplicar antes do deploy: a adesão confere a versão do regulamento.

-- Iguais a src/lib/regulamento.ts e src/lib/copy.ts.
create or replace function public.versao_regulamento()
returns text
language sql
immutable
set search_path = public
as $$ select '2026-12-27'::text; $$;

create or replace function public.texto_consentimento(p_tipo text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_tipo
    when 'regulamento' then $texto$Li e aceito o regulamento do Clube Uniquas, versão de 27/12/2026. O grupo: O grupo é único e tem no máximo 50 integrantes. Radiante e Suprema ficam juntos, sem divisão de vagas por plano. O grupo pode começar com quem entrou, a partir de 12 integrantes. A clínica avisa a data de início e o calendário dos sorteios antes da primeira mensalidade. Reservar a vaga não gera cobrança. Ninguém paga antes de o grupo começar. As mensalidades: São 12 mensalidades, uma por mês, com vencimento no dia 5. Quem é sorteada continua pagando até a 12ª mensalidade. O sorteio: Há um sorteio por mês, no dia 10, do mês 1 ao mês 11. No mês 12 não há sorteio. Participa quem está com as mensalidades em dia e ainda não foi sorteada. A quantidade de sorteadas acompanha o tamanho do grupo. Com 50 integrantes, são 4 ou 5 por mês. Todas as integrantes em dia são sorteadas até o mês 11. O crédito: Cada sorteada recebe o crédito do seu plano, para usar em procedimentos da clínica pelo preço de membro. O crédito inteiro pode ser usado a partir do dia do sorteio, de uma vez ou aos poucos. O crédito pode ser usado até 1 ano depois do primeiro sorteio do grupo. A data é a mesma para todas, em qualquer mês em que tenham sido sorteadas. Depois dessa data, o saldo que não foi usado deixa de valer. No Suprema, o crédito pode ser dividido com outra pessoa. No Radiante, o uso é só da titular. O desconto e o presente de boas-vindas: O desconto do plano vale durante os 12 meses, sobre a tabela da clínica, no que for feito fora do crédito. Com a primeira mensalidade paga, a integrante recebe o presente de boas-vindas: um peeling no Radiante ou um microagulhamento no Suprema, com horário marcado. Em caso de atraso: Sorteio, crédito e desconto só valem com a mensalidade em dia. Em atraso, a integrante fica fora do sorteio, o crédito fica bloqueado e vale o preço de tabela, até regularizar. O prazo do crédito não para de contar nesse período. A avaliação: Todo procedimento passa antes por uma avaliação na clínica.$texto$
    when 'whatsapp_opt_in' then $texto$Aceito receber mensagens de WhatsApp sobre a minha participação no Clube Uniquas. Este aceite é opcional e separado do regulamento.$texto$
    when 'whatsapp_lista' then $texto$Quero receber no WhatsApp o aviso de abertura das vagas e as novidades do Clube Uniquas. Posso sair da lista quando quiser, é só pedir por mensagem.$texto$
    else null
  end;
$$;

-- A mesma conta de src/lib/regra-credito.ts.
create or replace function public.fase_do_credito(p_credito_id uuid, p_data date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_grupo uuid;
  v_sorteio date;
  v_mes int;
  v_fim date;
begin
  select s.grupo_id, s.data_sorteio, s.mes
    into v_grupo, v_sorteio, v_mes
  from public.creditos c
  join public.sorteios s on s.id = c.sorteio_id
  where c.id = p_credito_id;
  if not found then raise exception 'credito_inexistente'; end if;

  -- 1 ano depois do primeiro sorteio do grupo.
  v_fim := coalesce(
    (select c.data_prevista + interval '12 months' from public.calendario_sorteio c where c.grupo_id = v_grupo and c.mes = 1),
    v_sorteio + (13 - v_mes) * interval '1 month'
  )::date;

  return jsonb_build_object(
    'fase', case when p_data < v_sorteio then 'antes_do_sorteio' when p_data > v_fim then 'vencido' else 'liberado' end,
    'ate', v_fim
  );
end;
$$;

notify pgrst, 'reload schema';
