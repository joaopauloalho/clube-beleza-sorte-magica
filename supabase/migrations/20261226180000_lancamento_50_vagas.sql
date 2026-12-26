-- Clube Uniquas. Só no projeto ooyyenjndsaptlxidgko. Não aplicar em pvkrwjryvwsfwaxougyy (Hub).
-- Modelo de lançamento:
-- 1) Dois planos à venda. As linhas antigas ficam guardadas, fora da venda.
-- 2) Grupo único de até 50 vagas, com planos misturados. O operador abre as vagas e inicia o grupo.
-- 3) "Em dia" sai dos pagamentos do ciclo, não de uma marca que nunca vencia.
-- 4) Crédito em duas partes: um procedimento após o sorteio e o restante com a 6ª mensalidade paga.
-- 5) Lista de espera com origem e ficha de contato, que só o operador lê e altera.
-- Não há UPDATE nem DELETE em public.leads. Consentimentos já gravados não são reescritos.
-- Aplicar antes do deploy. No intervalo, o site que está no ar continua gravando a lista de espera. A adesão
-- já está fechada nele, e no banco nenhum grupo está aberto.
-- Para voltar atrás: desativar as duas linhas novas de planos, reativar as três antigas e publicar o deploy
-- anterior. Nenhum cadastro se perde.

-- ---------------------------------------------------------------------------
-- 1) Planos. A fonte dos valores é src/lib/plans.ts; o teste do repositório compara.
-- Preço novo é linha nova: quem assinou antes continua ligada à linha que contratou, e o produto da
-- AbacatePay de uma linha nunca é reaproveitado com outro valor.
-- ---------------------------------------------------------------------------
drop index if exists public.planos_slug_uidx;
create unique index if not exists planos_slug_ativo_uidx
  on public.planos (slug)
  where slug is not null and ativo;

update public.planos
set ativo = false
where coalesce(ativo, true)
  and (coalesce(slug, ''), preco) not in (('radiante', 99), ('suprema', 149));

insert into public.planos (
  nome, slug, preco, total_12_meses, credito_sorteio, desconto_servicos, preco_membro_pct,
  bonus_clinica_pct, brinde, valor_brinde, destaque, ativo
)
select v.*
from (
  values
    ('Beleza Radiante'::text, 'radiante'::text, 99::numeric, 1188::numeric, 1500::numeric, '15%'::text, 15::numeric,
     26::numeric, 'Peeling'::text, 249::numeric, false, true),
    ('Beleza Suprema', 'suprema', 149, 1788, 2400, '20%', 20,
     34, 'Microagulhamento', 349, true, true)
) as v(nome, slug, preco, total_12, credito, desconto, membro, bonus, brinde, valor_brinde, destaque, ativo)
where not exists (select 1 from public.planos p where p.slug = v.slug and p.preco = v.preco);

-- A integrante continua vendo o plano que contratou, mesmo depois que ele sai da venda.
drop policy if exists planos_select_da_integrante on public.planos;
create policy planos_select_da_integrante on public.planos
  for select to authenticated
  using (
    (select public.is_operator())
    or id in (select plano_id from public.membros where user_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- 2) Textos de aceite. Iguais a src/lib/regulamento.ts e src/lib/copy.ts.
-- ---------------------------------------------------------------------------
alter table public.consentimentos add column if not exists versao text;

create or replace function public.versao_regulamento()
returns text
language sql
immutable
set search_path = public
as $$ select '2026-12-26'::text; $$;

create or replace function public.texto_consentimento(p_tipo text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_tipo
    when 'regulamento' then $texto$Li e aceito o regulamento do Clube Uniquas, versão de 26/12/2026. O grupo: O grupo é único e tem no máximo 50 integrantes. Radiante e Suprema ficam juntos, sem divisão de vagas por plano. O grupo pode começar com quem entrou, a partir de 12 integrantes. A clínica avisa a data de início e o calendário dos sorteios antes da primeira mensalidade. Reservar a vaga não gera cobrança. Ninguém paga antes de o grupo começar. As mensalidades: São 12 mensalidades, uma por mês, com vencimento no dia 5. Quem é sorteada continua pagando até a 12ª mensalidade. O sorteio: Há um sorteio por mês, no dia 10, do mês 1 ao mês 11. No mês 12 não há sorteio. Participa quem está com as mensalidades em dia e ainda não foi sorteada. A quantidade de sorteadas acompanha o tamanho do grupo. Com 50 integrantes, são 4 ou 5 por mês. Todas as integrantes em dia são sorteadas até o mês 11. O crédito: Cada sorteada recebe o crédito do seu plano, para usar em procedimentos da clínica pelo preço de membro. Um procedimento pode ser feito logo após o sorteio, em até 60 dias. O restante do crédito abre com a 6ª mensalidade paga e vale por 60 dias, contados desse pagamento ou do sorteio, o que acontecer por último. Se o primeiro procedimento não for feito em 60 dias, o valor não se perde: ele entra no restante. Nenhum prazo passa do último dia do mês 12. No Suprema, o crédito pode ser dividido com outra pessoa. No Radiante, o uso é só da titular. O desconto e a entrada: O desconto do plano vale durante os 12 meses, sobre a tabela da clínica, no que for feito fora do crédito. Com a primeira mensalidade paga, a integrante do Radiante faz um peeling e a do Suprema faz um microagulhamento, com horário marcado. Em caso de atraso: Sorteio, crédito e desconto só valem com a mensalidade em dia. Em atraso, a integrante fica fora do sorteio, o crédito fica bloqueado e vale o preço de tabela, até regularizar. O prazo do crédito não para de contar nesse período. A avaliação: Todo procedimento passa antes por uma avaliação na clínica.$texto$
    when 'whatsapp_opt_in' then $texto$Aceito receber mensagens de WhatsApp sobre a minha participação no Clube Uniquas. Este aceite é opcional e separado do regulamento.$texto$
    when 'whatsapp_lista' then $texto$Quero receber no WhatsApp o aviso de abertura das vagas e as novidades do Clube Uniquas. Posso sair da lista quando quiser, é só pedir por mensagem.$texto$
    else null
  end;
$$;

create or replace function public.valor_em_reais(p_valor numeric)
returns text
language sql
immutable
set search_path = public
as $$ select 'R$ ' || translate(to_char(p_valor, 'FM999,999,990.00'), ',.', '.,'); $$;

-- ---------------------------------------------------------------------------
-- 3) Mensalidade em dia, calculada pelos pagamentos.
-- O ciclo começa no mês do primeiro sorteio previsto. A mensalidade vence no dia 5.
-- src/lib/mensalidades.ts faz a mesma conta para as telas.
-- ---------------------------------------------------------------------------
create index if not exists pagamentos_membro_idx on public.pagamentos (membro_id);

create or replace function public.hoje_do_clube()
returns date
language sql
stable
set search_path = public
as $$ select (now() at time zone 'America/Sao_Paulo')::date; $$;

create or replace function public.meses_pagos(p_membro_id uuid)
returns table (mes date, pago_em timestamptz)
language sql
stable
set search_path = public
as $$
  select date_trunc('month', coalesce(p.competencia, p.created_at::date))::date, min(p.created_at)
  from public.pagamentos p
  where p.membro_id = p_membro_id and p.status = 'pago'
  group by 1;
$$;

-- Em dia: a primeira mensalidade entrou e todas as que venceram até a data estão pagas.
create or replace function public.mensalidades_em_dia(p_membro_id uuid, p_data date)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (select 1 from public.meses_pagos(p_membro_id))
    and not exists (
      select 1
      from public.membros m
      join public.calendario_sorteio c on c.grupo_id = m.grupo_id and c.mes = 1
      cross join generate_series(0, 11) n
      cross join lateral (
        select (date_trunc('month', c.data_prevista) + n * interval '1 month')::date as mes
      ) devida
      where m.id = p_membro_id
        and devida.mes + 4 < p_data
        and not exists (select 1 from public.meses_pagos(p_membro_id) pago where pago.mes = devida.mes)
    );
$$;

create or replace function public.atualizar_em_dia(p_membro_id uuid, p_data date)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_em_dia boolean := public.mensalidades_em_dia(p_membro_id, p_data);
begin
  update public.membros
  set em_dia = v_em_dia,
      status = case
                 when v_em_dia and status = 'inadimplente' then 'ativo'
                 when not v_em_dia and status = 'ativo' then 'inadimplente'
                 else status end
  where id = p_membro_id and status <> 'cancelado';
  return v_em_dia;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4) Grupo único, planos misturados. Grupo misto tem plano_id nulo.
-- ---------------------------------------------------------------------------
alter table public.grupos alter column total_vagas set default 50;

-- Só um grupo misto recebe adesões por vez.
create unique index if not exists grupos_misto_aberto_uidx
  on public.grupos ((plano_id is null))
  where plano_id is null and status = 'aberto';

-- O site público pergunta só se há vaga. A quantidade fica no painel.
create or replace function public.adesao_aberta()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.grupos g
    where g.plano_id is null
      and g.status = 'aberto'
      and coalesce(g.vagas_preenchidas, 0) < coalesce(g.total_vagas, 50)
  );
$$;

drop function if exists public.criar_grupo(text, uuid, uuid);
create or replace function public.criar_grupo(p_nome text, p_ator uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nome text := trim(coalesce(p_nome, ''));
  v_id uuid;
begin
  if p_ator is null then raise exception 'ator_obrigatorio'; end if;
  if char_length(v_nome) < 2 or char_length(v_nome) > 80 then raise exception 'nome_invalido'; end if;
  if exists (select 1 from public.grupos where plano_id is null and status = 'aberto') then
    raise exception 'grupo_ja_aberto';
  end if;

  insert into public.grupos (nome, plano_id, total_vagas, vagas_preenchidas, status)
  values (v_nome, null, 50, 0, 'aberto')
  returning id into v_id;

  insert into public.auditoria (ator, acao, entidade, entidade_id, depois)
  values (p_ator, 'grupo_criado', 'grupo', v_id, jsonb_build_object('nome', v_nome, 'total_vagas', 50));

  return jsonb_build_object('ok', true, 'grupo_id', v_id, 'nome', v_nome);
exception
  when unique_violation then raise exception 'grupo_ja_aberto';
end;
$$;

-- Fecha as adesões e começa o ciclo com quem entrou. O calendário vem pronto do TypeScript
-- (calendarioPadrao) e o banco confere se a conta fecha com o tamanho real do grupo.
create or replace function public.iniciar_grupo(
  p_grupo_id uuid,
  p_calendario int[],
  p_primeiro_sorteio date,
  p_ator uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inicio timestamptz;
  v_total int;
begin
  if p_ator is null then raise exception 'ator_obrigatorio'; end if;

  -- A mesma trava da adesão: ninguém entra enquanto o grupo começa.
  perform pg_advisory_xact_lock(hashtext('clube_uniquas_adesao'));

  select cobranca_iniciada_em into v_inicio from public.grupos where id = p_grupo_id for update;
  if not found then raise exception 'grupo_inexistente'; end if;
  if v_inicio is not null then raise exception 'grupo_ja_iniciado'; end if;
  if p_primeiro_sorteio is null or p_primeiro_sorteio < public.hoje_do_clube() then
    raise exception 'data_do_sorteio_invalida';
  end if;

  select count(*) into v_total
  from public.membros where grupo_id = p_grupo_id and status <> 'cancelado';
  if v_total < 12 then raise exception 'grupo_pequeno'; end if;

  update public.membros
  set status = 'ativo'
  where grupo_id = p_grupo_id and status in ('aguardando_grupo', 'aguardando_pix');

  perform public.salvar_calendario_sorteio(p_grupo_id, p_calendario, p_primeiro_sorteio, 'Início do grupo', p_ator);

  update public.grupos
  set total_vagas = v_total, vagas_preenchidas = v_total, status = 'completo', cobranca_iniciada_em = now()
  where id = p_grupo_id;

  insert into public.auditoria (ator, acao, entidade, entidade_id, depois)
  values (p_ator, 'grupo_iniciado', 'grupo', p_grupo_id,
          jsonb_build_object('integrantes', v_total, 'primeiro_sorteio', p_primeiro_sorteio, 'calendario', to_jsonb(p_calendario)));

  return jsonb_build_object('ok', true, 'integrantes', v_total, 'calendario', to_jsonb(p_calendario));
end;
$$;

-- Quem desistiu antes do início libera a vaga. Depois do início, a regra de cancelamento ainda não foi decidida.
create or replace function public.cancelar_reserva(p_membro_id uuid, p_motivo text, p_ator uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_membro public.membros%rowtype;
  v_grupo public.grupos%rowtype;
  v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
  v_vagas int;
begin
  if p_ator is null then raise exception 'ator_obrigatorio'; end if;
  if v_motivo is null or char_length(v_motivo) < 5 then raise exception 'motivo_obrigatorio'; end if;
  if char_length(v_motivo) > 300 then raise exception 'observacao_longa'; end if;

  perform pg_advisory_xact_lock(hashtext('clube_uniquas_adesao'));

  select * into v_membro from public.membros where id = p_membro_id for update;
  if not found then raise exception 'membro_inexistente'; end if;
  if v_membro.status = 'cancelado' then raise exception 'membro_cancelado'; end if;
  select * into v_grupo from public.grupos where id = v_membro.grupo_id for update;
  if v_grupo.cobranca_iniciada_em is not null then raise exception 'grupo_ja_iniciado'; end if;

  update public.membros
  set status = 'cancelado', em_dia = false, cota = null, numero_sorteio = null
  where id = p_membro_id;

  select count(*) into v_vagas
  from public.membros where grupo_id = v_grupo.id and status <> 'cancelado';

  update public.grupos
  set vagas_preenchidas = v_vagas,
      status = case
                 when status = 'completo' and not exists (
                   select 1 from public.grupos outro where outro.plano_id is null and outro.status = 'aberto'
                 ) then 'aberto'
                 else status end
  where id = v_grupo.id;

  insert into public.auditoria (ator, acao, entidade, entidade_id, antes, depois, motivo)
  values (p_ator, 'reserva_cancelada', 'membro', p_membro_id,
          jsonb_build_object('status', v_membro.status, 'cota', v_membro.cota),
          jsonb_build_object('status', 'cancelado', 'vagas_preenchidas', v_vagas), v_motivo);

  return jsonb_build_object('ok', true, 'vagas_preenchidas', v_vagas);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5) Adesão no grupo único. Quem já está na lista de espera pode aderir.
-- A versão do regulamento vem da tela: página antiga em cache não grava aceite de texto que não mostrou.
-- ---------------------------------------------------------------------------
drop function if exists public.reservar_cota(text, text, text, text, boolean, boolean);
create or replace function public.reservar_cota(
  p_plano_slug text,
  p_nome text,
  p_cpf text,
  p_whatsapp text,
  p_aceitou_regulamento boolean,
  p_opt_in_whatsapp boolean,
  p_versao_regulamento text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_nome text := trim(coalesce(p_nome, ''));
  v_cpf text := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  v_norm text := public.whatsapp_normalizado(p_whatsapp);
  v_plano public.planos%rowtype;
  v_grupo public.grupos%rowtype;
  v_membro public.membros%rowtype;
  v_vagas int;
  v_total int;
  v_cota int;
  v_lead_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'erro', 'nao_autenticado');
  end if;

  -- Uma adesão por vez: vaga, cota e cadastro são conferidos sem corrida.
  perform pg_advisory_xact_lock(hashtext('clube_uniquas_adesao'));

  select * into v_membro from public.membros where user_id = v_uid;
  if found then
    if v_membro.status = 'cancelado' then
      return jsonb_build_object('ok', false, 'erro', 'reserva_cancelada');
    end if;
    select * into v_grupo from public.grupos where id = v_membro.grupo_id;
    return jsonb_build_object(
      'ok', true, 'status', 'ja_reservado', 'membro_id', v_membro.id, 'cota', v_membro.cota,
      'grupo_id', v_grupo.id, 'grupo_nome', v_grupo.nome
    );
  end if;

  if p_versao_regulamento is distinct from public.versao_regulamento() then
    return jsonb_build_object('ok', false, 'erro', 'pagina_desatualizada');
  end if;
  if not coalesce(p_aceitou_regulamento, false) then
    return jsonb_build_object('ok', false, 'erro', 'regulamento');
  end if;
  if char_length(v_nome) < 3 or char_length(v_nome) > 120 then
    return jsonb_build_object('ok', false, 'erro', 'nome');
  end if;
  if not public.cpf_valido(v_cpf) then
    return jsonb_build_object('ok', false, 'erro', 'cpf');
  end if;
  if v_norm !~ '^[1-9]{2}9[0-9]{8}$' then
    return jsonb_build_object('ok', false, 'erro', 'whatsapp');
  end if;

  select email into v_email from auth.users where id = v_uid;
  if v_email is null then
    return jsonb_build_object('ok', false, 'erro', 'sem_email');
  end if;

  select * into v_plano from public.planos where slug = p_plano_slug and ativo;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'plano_inexistente');
  end if;

  select * into v_grupo
  from public.grupos g
  where g.plano_id is null
    and g.status = 'aberto'
    and coalesce(g.vagas_preenchidas, 0) < coalesce(g.total_vagas, 50)
  order by g.created_at
  limit 1
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'vagas_fechadas');
  end if;
  v_total := coalesce(v_grupo.total_vagas, 50);

  -- Só impede quando o dado já pertence a uma adesão. Cadastro da lista de espera não trava ninguém.
  -- Vem depois do plano e da vaga, e não diz qual dos dois repetiu: assim ninguém usa a adesão para
  -- descobrir se um CPF ou um WhatsApp é de uma integrante.
  if exists (
    select 1 from public.leads l
    where l.user_id is not null
      and (l.cpf = v_cpf or public.whatsapp_normalizado(l.whatsapp) = v_norm)
  ) then
    return jsonb_build_object('ok', false, 'erro', 'cadastro_existente');
  end if;

  -- A menor cota livre: uma reserva cancelada devolve o número.
  select min(n) into v_cota
  from generate_series(1, v_total) n
  where not exists (select 1 from public.membros m where m.grupo_id = v_grupo.id and m.cota = n);

  -- Cadastro novo, ligado à conta. O da lista de espera, se houver, fica como está.
  insert into public.leads (
    nome, email, whatsapp, whatsapp_normalizado, cpf, plano_interesse, status, dedupe_whatsapp, user_id
  ) values (
    v_nome,
    case when exists (select 1 from public.leads l where lower(l.email) = lower(v_email)) then null else v_email end,
    trim(p_whatsapp), v_norm, v_cpf, v_plano.nome, 'adesao',
    not exists (select 1 from public.leads l where l.dedupe_whatsapp and l.whatsapp_normalizado = v_norm),
    v_uid
  ) returning id into v_lead_id;

  insert into public.membros (
    lead_id, plano_id, grupo_id, user_id, cota, numero_sorteio, status, em_dia
  ) values (
    v_lead_id, v_plano.id, v_grupo.id, v_uid, v_cota, v_cota, 'aguardando_grupo', false
  ) returning * into v_membro;

  insert into public.consentimentos (lead_id, membro_id, tipo, aceito, texto_aceito, versao, origem)
  values (
    v_lead_id, v_membro.id, 'regulamento', true,
    public.texto_consentimento('regulamento')
      || ' Plano escolhido: ' || v_plano.nome
      || ', com 12 mensalidades de ' || public.valor_em_reais(v_plano.preco)
      || ', crédito de ' || public.valor_em_reais(v_plano.credito_sorteio)
      || ' no sorteio e ' || trim_scale(v_plano.preco_membro_pct) || '% de desconto.',
    public.versao_regulamento(), 'adesao'
  );

  if coalesce(p_opt_in_whatsapp, false) then
    insert into public.consentimentos (lead_id, membro_id, tipo, aceito, texto_aceito, versao, origem)
    values (v_lead_id, v_membro.id, 'whatsapp_opt_in', true, public.texto_consentimento('whatsapp_opt_in'),
            public.versao_regulamento(), 'adesao');
  end if;

  select count(*) into v_vagas
  from public.membros where grupo_id = v_grupo.id and status <> 'cancelado';

  update public.grupos
  set vagas_preenchidas = v_vagas,
      status = case when v_vagas >= v_total then 'completo' else status end
  where id = v_grupo.id;

  return jsonb_build_object(
    'ok', true, 'status', 'reservado', 'membro_id', v_membro.id, 'cota', v_cota,
    'grupo_id', v_grupo.id, 'grupo_nome', v_grupo.nome
  );
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'erro', 'conflito');
end;
$$;

-- ---------------------------------------------------------------------------
-- 6) Conferência, sorteio e pagamentos usando o "em dia" calculado.
-- ---------------------------------------------------------------------------
create or replace function public.confirmar_conferencia(p_grupo_id uuid, p_ator uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mes int;
  v_prevista date;
  v_hoje date := public.hoje_do_clube();
  v_elegiveis jsonb;
  v_fora jsonb;
begin
  perform 1 from public.grupos where id = p_grupo_id for update;
  if not found then raise exception 'grupo_inexistente'; end if;

  select coalesce(max(mes), 0) + 1 into v_mes from public.sorteios where grupo_id = p_grupo_id;
  if v_mes > 11 then raise exception 'ciclo_encerrado'; end if;
  select data_prevista into v_prevista
  from public.calendario_sorteio where grupo_id = p_grupo_id and mes = v_mes;
  if not found then raise exception 'calendario_nao_definido'; end if;
  -- Antes do dia 5 a mensalidade do mês ainda não venceu para ninguém.
  if v_hoje < date_trunc('month', v_prevista)::date + 4 then raise exception 'conferencia_cedo'; end if;

  perform public.atualizar_em_dia(m.id, greatest(v_hoje, v_prevista))
  from public.membros m
  where m.grupo_id = p_grupo_id and m.status <> 'cancelado';

  select coalesce(jsonb_agg(m.cota order by m.cota) filter (where m.em_dia and m.status = 'ativo'), '[]'::jsonb),
         coalesce(jsonb_agg(m.cota order by m.cota) filter (where not m.em_dia and m.status in ('ativo', 'inadimplente')), '[]'::jsonb)
    into v_elegiveis, v_fora
  from public.membros m
  where m.grupo_id = p_grupo_id and m.data_contemplacao is null;

  update public.calendario_sorteio
  set conferido_em = now(), conferido_por = p_ator
  where grupo_id = p_grupo_id and mes = v_mes;

  insert into public.auditoria (ator, acao, entidade, entidade_id, depois)
  values (p_ator, 'conferencia_confirmada', 'grupo', p_grupo_id,
          jsonb_build_object('mes', v_mes, 'cotas_elegiveis', v_elegiveis, 'cotas_fora_por_atraso', v_fora));

  return jsonb_build_object('ok', true, 'mes', v_mes, 'elegiveis', v_elegiveis, 'fora', v_fora);
end;
$$;

-- O que muda em relação à versão anterior:
-- o crédito já nasce liberado para o primeiro procedimento;
-- no mês 11 saem todas as que restam em dia, mesmo que um mês anterior tenha sorteado menos gente;
-- o calendário guarda a quantidade que saiu de fato, para a conta dos meses seguintes fechar;
-- a data não pode ser futura nem de antes do vencimento do mês, porque o prazo do crédito conta dela;
-- se um pagamento mudou a situação de alguém depois da conferência, ela precisa ser refeita;
-- a auditoria guarda quem fez o sorteio.
drop function if exists public.aplicar_sorteio(uuid, date, uuid[]);
create or replace function public.aplicar_sorteio(
  p_grupo_id uuid,
  p_data date,
  p_sorteados uuid[],
  p_ator uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cobranca timestamptz;
  v_mes int;
  v_total int;
  v_esperado int;
  v_quantidade int;
  v_prevista date;
  v_conferido timestamptz;
  v_elegiveis jsonb;
  v_sorteio_id uuid;
  v_chance numeric;
  v_membro uuid;
  v_valor int;
begin
  select cobranca_iniciada_em into v_cobranca
  from public.grupos
  where id = p_grupo_id
  for update;

  if not found then raise exception 'grupo_inexistente'; end if;
  if v_cobranca is null then raise exception 'cobranca_nao_iniciada'; end if;
  if p_data is null or p_data > public.hoje_do_clube() then raise exception 'data_futura'; end if;

  select coalesce(max(mes), 0) + 1 into v_mes from public.sorteios where grupo_id = p_grupo_id;
  if v_mes > 12 then raise exception 'ciclo_encerrado'; end if;

  select quantidade, data_prevista, conferido_em into v_quantidade, v_prevista, v_conferido
  from public.calendario_sorteio
  where grupo_id = p_grupo_id and mes = v_mes;
  if not found then raise exception 'calendario_nao_definido'; end if;
  if v_quantidade = 0 and v_mes <> 11 then raise exception 'mes_sem_sorteio'; end if;
  if v_conferido is null then raise exception 'conferencia_pendente'; end if;
  if p_data < date_trunc('month', v_prevista)::date + 4 then raise exception 'data_antes_do_vencimento'; end if;

  -- A marca gravada na conferência tem que bater com os pagamentos de agora: quem deve não entra e quem
  -- pagou não fica de fora.
  if exists (
    select 1 from public.membros m
    where m.grupo_id = p_grupo_id
      and m.data_contemplacao is null
      and m.status in ('ativo', 'inadimplente')
      and m.em_dia is distinct from public.mensalidades_em_dia(m.id, greatest(public.hoje_do_clube(), v_prevista))
  ) then
    raise exception 'elegibilidade_mudou';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('membro_id', m.id, 'cota', m.cota) order by m.cota), '[]'::jsonb),
         count(*)
    into v_elegiveis, v_total
  from public.membros m
  where m.grupo_id = p_grupo_id
    and m.em_dia
    and m.data_contemplacao is null
    and m.status = 'ativo';

  if v_total = 0 then raise exception 'sem_elegiveis'; end if;

  v_esperado := case when v_mes = 11 then v_total else least(v_quantidade, v_total) end;
  if coalesce(array_length(p_sorteados, 1), 0) <> v_esperado then
    raise exception 'quantidade_incorreta';
  end if;
  if (select count(distinct item) from unnest(p_sorteados) item) <> v_esperado then
    raise exception 'sorteados_repetidos';
  end if;
  if exists (
    select 1
    from unnest(p_sorteados) item
    where not exists (
      select 1
      from public.membros m
      where m.id = item
        and m.grupo_id = p_grupo_id
        and m.em_dia
        and m.data_contemplacao is null
        and m.status = 'ativo'
    )
  ) then
    raise exception 'elegibilidade_mudou';
  end if;

  v_chance := v_esperado::numeric / v_total;

  insert into public.sorteios (grupo_id, mes, data_sorteio, elegiveis, sorteados)
  values (p_grupo_id, v_mes, p_data, v_elegiveis, (select jsonb_agg(item) from unnest(p_sorteados) item))
  returning id into v_sorteio_id;

  foreach v_membro in array p_sorteados loop
    select round(p.credito_sorteio * 100)::int into v_valor
    from public.membros m
    join public.planos p on p.id = m.plano_id
    where m.id = v_membro;

    insert into public.creditos (membro_id, sorteio_id, valor_centavos, chance_real, mes, status)
    values (v_membro, v_sorteio_id, coalesce(v_valor, 0), v_chance, v_mes, 'liberado');

    update public.membros
    set status = 'sorteado', data_contemplacao = p_data::timestamptz
    where id = v_membro;
  end loop;

  update public.grupos set ultimo_mes_sorteado = v_mes where id = p_grupo_id;
  update public.calendario_sorteio
  set quantidade = v_esperado
  where grupo_id = p_grupo_id and mes = v_mes and quantidade <> v_esperado;

  insert into public.auditoria (ator, acao, entidade, entidade_id, depois)
  values (p_ator, 'sorteio_realizado', 'grupo', p_grupo_id,
          jsonb_build_object('mes', v_mes, 'quantidade', v_esperado, 'concorriam', v_total, 'chance_real', v_chance));

  return jsonb_build_object('ok', true, 'sorteio_id', v_sorteio_id, 'mes', v_mes,
                            'elegiveis', v_elegiveis, 'chance_real', v_chance);
end;
$$;

create or replace function public.registrar_pagamento_manual(
  p_membro_id uuid,
  p_competencia date,
  p_valor_centavos int,
  p_forma text,
  p_observacao text,
  p_ator uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_membro public.membros%rowtype;
  v_comp date := date_trunc('month', p_competencia)::date;
  v_obs text := nullif(trim(coalesce(p_observacao, '')), '');
  v_inicio date;
  v_em_dia boolean;
  v_id uuid;
begin
  if p_ator is null then raise exception 'ator_obrigatorio'; end if;
  if p_forma not in ('dinheiro', 'pix_direto', 'cartao_presencial', 'outro') then raise exception 'forma_invalida'; end if;
  if p_forma = 'outro' and v_obs is null then raise exception 'observacao_obrigatoria'; end if;
  if v_obs is not null and char_length(v_obs) > 300 then raise exception 'observacao_longa'; end if;
  if p_valor_centavos is null or p_valor_centavos <= 0 or p_valor_centavos > 1000000 then raise exception 'valor_invalido'; end if;
  if p_competencia is null then raise exception 'competencia_invalida'; end if;

  select * into v_membro from public.membros where id = p_membro_id for update;
  if not found then raise exception 'membro_inexistente'; end if;
  if v_membro.status = 'cancelado' then raise exception 'membro_cancelado'; end if;

  -- Ninguém paga antes de o grupo começar, e a mensalidade é sempre de um dos 12 meses do ciclo.
  select date_trunc('month', c.data_prevista)::date into v_inicio
  from public.calendario_sorteio c
  join public.grupos g on g.id = c.grupo_id
  where c.grupo_id = v_membro.grupo_id and c.mes = 1 and g.cobranca_iniciada_em is not null;
  if v_inicio is null then raise exception 'cobranca_nao_iniciada'; end if;
  if v_comp < v_inicio or v_comp > (v_inicio + interval '11 months')::date then
    raise exception 'competencia_fora_do_ciclo';
  end if;

  if exists (select 1 from public.meses_pagos(p_membro_id) pago where pago.mes = v_comp) then
    raise exception 'ja_pago_na_competencia';
  end if;

  insert into public.pagamentos (
    membro_id, assinatura_id, grupo_id, competencia, valor_centavos, status, dev_mode,
    origem, forma_manual, registrado_por, observacao
  )
  values (
    p_membro_id,
    (select a.id from public.assinaturas a where a.membro_id = p_membro_id limit 1),
    v_membro.grupo_id, v_comp, p_valor_centavos, 'pago', false,
    'manual', p_forma, p_ator, v_obs
  )
  returning id into v_id;

  -- Pagar um mês antigo não coloca em dia quem ainda deve outro.
  v_em_dia := public.atualizar_em_dia(p_membro_id, public.hoje_do_clube());

  insert into public.auditoria (ator, acao, entidade, entidade_id, antes, depois, motivo)
  values (p_ator, 'pagamento_manual', 'pagamento', v_id,
          jsonb_build_object('em_dia', v_membro.em_dia, 'status', v_membro.status),
          jsonb_build_object('competencia', v_comp, 'valor_centavos', p_valor_centavos, 'forma', p_forma, 'em_dia', v_em_dia),
          v_obs);

  return jsonb_build_object('ok', true, 'pagamento_id', v_id, 'em_dia', v_em_dia);
end;
$$;

create or replace function public.reverter_pagamento_manual(
  p_pagamento_id uuid,
  p_motivo text,
  p_ator uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pag public.pagamentos%rowtype;
  v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
  v_em_dia boolean;
begin
  if p_ator is null then raise exception 'ator_obrigatorio'; end if;
  if v_motivo is null or char_length(v_motivo) < 5 then raise exception 'motivo_obrigatorio'; end if;

  select * into v_pag from public.pagamentos where id = p_pagamento_id for update;
  if not found then raise exception 'pagamento_inexistente'; end if;
  if v_pag.origem <> 'manual' then raise exception 'so_pagamento_manual'; end if;
  if v_pag.status <> 'pago' then raise exception 'pagamento_nao_esta_pago'; end if;

  update public.pagamentos
  set status = 'estornado', revertido_em = now(), revertido_por = p_ator, revertido_motivo = v_motivo
  where id = p_pagamento_id;

  v_em_dia := public.atualizar_em_dia(v_pag.membro_id, public.hoje_do_clube());

  insert into public.auditoria (ator, acao, entidade, entidade_id, antes, depois, motivo)
  values (p_ator, 'pagamento_manual_estornado', 'pagamento', p_pagamento_id,
          jsonb_build_object('status', 'pago'), jsonb_build_object('status', 'estornado', 'em_dia', v_em_dia), v_motivo);

  return jsonb_build_object('ok', true, 'em_dia', v_em_dia);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7) Crédito em duas partes. src/lib/regra-credito.ts faz a mesma conta para as telas.
-- ---------------------------------------------------------------------------
create or replace function public.fase_do_credito(p_credito_id uuid, p_data date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_membro uuid;
  v_grupo uuid;
  v_sorteio date;
  v_mes int;
  v_fim date;
  v_sexta date;
  v_faltam int;
  v_ate date;
  v_fase text;
begin
  select c.membro_id, s.grupo_id, s.data_sorteio, s.mes
    into v_membro, v_grupo, v_sorteio, v_mes
  from public.creditos c
  join public.sorteios s on s.id = c.sorteio_id
  where c.id = p_credito_id;
  if not found then raise exception 'credito_inexistente'; end if;

  -- Último dia do mês 12 do grupo.
  select (date_trunc('month', coalesce(
            (select c.data_prevista from public.calendario_sorteio c where c.grupo_id = v_grupo and c.mes = 12),
            v_sorteio + (12 - v_mes) * interval '1 month'
          )) + interval '1 month - 1 day')::date
    into v_fim;

  -- Dia em que a 6ª mensalidade foi registrada como paga.
  select (pago.pago_em at time zone 'America/Sao_Paulo')::date into v_sexta
  from public.meses_pagos(v_membro) pago
  order by pago.pago_em
  offset 5 limit 1;
  select greatest(0, 6 - count(*))::int into v_faltam from public.meses_pagos(v_membro);

  if p_data < v_sorteio then
    v_fase := 'antes_do_sorteio';
  elsif v_sexta is not null and p_data >= v_sexta then
    v_ate := least(greatest(v_sorteio, v_sexta) + 60, v_fim);
    v_fase := case when p_data <= v_ate then 'restante' else 'vencido' end;
  else
    v_ate := least(v_sorteio + 60, v_fim);
    if p_data <= v_ate and not exists (
      select 1 from public.usos_credito u
      where u.credito_id = p_credito_id and u.status = 'ativo' and (v_sexta is null or u.data_uso < v_sexta)
    ) then
      v_fase := 'primeiro_procedimento';
    elsif p_data > v_fim then
      v_fase := 'vencido';
      v_ate := v_fim;
    else
      v_fase := 'aguardando_sexta';
      v_ate := null;
    end if;
  end if;

  return jsonb_build_object('fase', v_fase, 'ate', v_ate, 'faltam', v_faltam);
end;
$$;

create or replace function public.liberar_credito(p_credito_id uuid, p_ator uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_credito public.creditos%rowtype;
begin
  if p_ator is null then raise exception 'ator_obrigatorio'; end if;

  select * into v_credito from public.creditos where id = p_credito_id for update;
  if not found then raise exception 'credito_inexistente'; end if;
  if v_credito.status = 'liberado' then raise exception 'ja_liberado'; end if;
  if v_credito.status <> 'a_liberar' then raise exception 'status_invalido'; end if;
  if not public.atualizar_em_dia(v_credito.membro_id, public.hoje_do_clube()) then
    raise exception 'credito_bloqueado_por_atraso';
  end if;

  update public.creditos set status = 'liberado' where id = p_credito_id;

  insert into public.auditoria (ator, acao, entidade, entidade_id, antes, depois)
  values (
    p_ator, 'credito_liberado', 'credito', p_credito_id,
    jsonb_build_object('status', 'a_liberar', 'bloqueado', v_credito.bloqueado),
    jsonb_build_object('status', 'liberado')
  );

  return jsonb_build_object('ok', true, 'credito_id', p_credito_id, 'status', 'liberado');
end;
$$;

-- A lista precisa ser a mesma de src/lib/procedimentos.ts. O teste do repositório confere.
create or replace function public.registrar_uso_credito(
  p_credito_id uuid,
  p_procedimento_id text,
  p_procedimento_nome text,
  p_valor_centavos int,
  p_data date,
  p_observacao text,
  p_usado_por text,
  p_ator uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_credito public.creditos%rowtype;
  v_slug text;
  v_obs text := nullif(trim(coalesce(p_observacao, '')), '');
  v_usado text := nullif(trim(coalesce(p_usado_por, '')), '');
  v_hoje date := public.hoje_do_clube();
  v_fase text;
  v_usado_soma int;
  v_saldo int;
  v_id uuid;
begin
  if p_ator is null then raise exception 'ator_obrigatorio'; end if;
  if p_valor_centavos is null or p_valor_centavos <= 0 or p_valor_centavos > 10000000 then
    raise exception 'valor_invalido';
  end if;
  if p_data is null then raise exception 'data_invalida'; end if;
  if p_data > v_hoje then raise exception 'data_futura'; end if;
  if v_obs is not null and char_length(v_obs) > 300 then raise exception 'observacao_longa'; end if;
  if v_usado is not null and (char_length(v_usado) < 2 or char_length(v_usado) > 80) then
    raise exception 'usado_por_invalido';
  end if;
  if not exists (
    select 1 from (values
      ('toxina-1-area', 'Toxina 1 área'),
      ('preenchimento', 'Preenchimento'),
      ('toxina-botulinica', 'Botox feminino'),
      ('toxina-masculina', 'Botox masculino'),
      ('toxina-full-face', 'Toxina full face'),
      ('bioestimulador', 'Bioestimulador'),
      ('limpeza', 'Limpeza de pele'),
      ('peeling', 'Peeling'),
      ('mmp', 'Microagulhamento'),
      ('protocolo-noiva', 'Protocolo noiva'),
      ('mmp-pdrn', 'Microagulhamento com PDRN'),
      ('mmp-peeling', 'Microagulhamento + Peeling'),
      ('skinbooster', 'Skinbooster')
    ) as procedimento(id, nome)
    where procedimento.id = p_procedimento_id and procedimento.nome = p_procedimento_nome
  ) then
    raise exception 'procedimento_invalido';
  end if;

  select * into v_credito from public.creditos where id = p_credito_id for update;
  if not found then raise exception 'credito_inexistente'; end if;

  select p.slug into v_slug
  from public.membros m
  left join public.planos p on p.id = m.plano_id
  where m.id = v_credito.membro_id
  for update of m;
  if not found then raise exception 'membro_inexistente'; end if;

  if v_credito.status <> 'liberado' then raise exception 'credito_nao_liberado'; end if;
  if not public.atualizar_em_dia(v_credito.membro_id, v_hoje) then
    raise exception 'credito_bloqueado_por_atraso';
  end if;
  if v_slug is distinct from 'suprema' and v_usado is not null then raise exception 'uso_individual'; end if;

  v_fase := public.fase_do_credito(p_credito_id, p_data) ->> 'fase';
  if v_fase = 'antes_do_sorteio' then raise exception 'uso_antes_do_sorteio'; end if;
  if v_fase = 'vencido' then raise exception 'prazo_do_credito_vencido'; end if;
  if v_fase = 'aguardando_sexta' then raise exception 'restante_so_na_sexta_mensalidade'; end if;

  select coalesce(sum(valor_centavos), 0) into v_usado_soma
  from public.usos_credito
  where credito_id = p_credito_id and status = 'ativo';

  v_saldo := v_credito.valor_centavos - v_usado_soma;
  if p_valor_centavos > v_saldo then raise exception 'saldo_insuficiente'; end if;

  insert into public.usos_credito (
    credito_id, membro_id, procedimento_id, procedimento_nome, valor_centavos,
    data_uso, observacao, usado_por, status, registrado_por
  ) values (
    p_credito_id, v_credito.membro_id, p_procedimento_id, p_procedimento_nome, p_valor_centavos,
    p_data, v_obs, v_usado, 'ativo', p_ator
  )
  returning id into v_id;

  insert into public.auditoria (ator, acao, entidade, entidade_id, depois)
  values (
    p_ator, 'credito_usado', 'uso_credito', v_id,
    jsonb_build_object(
      'credito_id', p_credito_id,
      'procedimento_id', p_procedimento_id,
      'procedimento_nome', p_procedimento_nome,
      'valor_centavos', p_valor_centavos,
      'data_uso', p_data,
      'usado_por', v_usado,
      'fase', v_fase,
      'saldo_depois', v_saldo - p_valor_centavos
    )
  );

  return jsonb_build_object('ok', true, 'uso_id', v_id, 'saldo_centavos', v_saldo - p_valor_centavos);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8) Lista de espera com origem e ficha de contato.
-- O formulário público só cria. Quem lê e altera a ficha é o operador.
-- ---------------------------------------------------------------------------
create or replace function public.instagram_normalizado(p_instagram text)
returns text
language sql
immutable
set search_path = public
as $$
  select case when usuario ~ '^[a-z0-9._]{1,30}$' then usuario end
  from (
    select regexp_replace(regexp_replace(regexp_replace(
      lower(trim(coalesce(p_instagram, ''))),
      '^(https?://)?((www|m)\.)?instagram\.com/', ''),
      '[/?#].*$', ''),
      '^@+', '') as usuario
  ) t;
$$;

create table if not exists public.crm_contatos (
  lead_id uuid primary key references public.leads (id) on delete cascade,
  instagram text check (instagram ~ '^[a-z0-9._]{1,30}$'),
  origem text not null default 'site'
    check (origem in ('site', 'sorteio-instagram', 'instagram', 'anuncio', 'parceiro', 'clinica')),
  etapa text not null default 'na_lista'
    check (etapa in ('na_lista', 'conversando', 'assinou', 'agora_nao')),
  motivo_agora_nao text check (motivo_agora_nao in ('preco', 'tempo', 'medo', 'saiu', 'outro')),
  observacoes text check (char_length(observacoes) <= 1000),
  ultimo_contato_em date,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid,
  constraint crm_contatos_motivo_so_no_agora_nao check ((etapa = 'agora_nao') = (motivo_agora_nao is not null))
);

alter table public.crm_contatos enable row level security;
revoke all on public.crm_contatos from anon, authenticated;
grant select on public.crm_contatos to authenticated;

drop policy if exists crm_contatos_select_operador on public.crm_contatos;
create policy crm_contatos_select_operador on public.crm_contatos
  for select to authenticated
  using ((select public.is_operator()));

-- O site grava pela função abaixo. A política antiga deixava qualquer visitante inserir direto na
-- tabela, sem aceite.
drop policy if exists leads_insert_lista on public.leads;

-- Cada pessoa lê só o cadastro ligado à própria conta. A regra antiga aceitava qualquer conta com o mesmo
-- e-mail, e o e-mail só prova quem é a pessoa se a confirmação estiver ligada no Supabase.
drop policy if exists leads_select_own_or_operator on public.leads;
create policy leads_select_own_or_operator on public.leads
  for select to authenticated
  using ((select public.is_operator()) or user_id = (select auth.uid()));

-- p_aceitou_regulamento continua só para a página antiga em cache; a lista não pede mais o regulamento.
-- Essa página não manda origem, e o aceite dela é guardado com o texto que ela mostrou.
-- A resposta é a mesma para número novo e repetido: ninguém descobre quem está na lista.
drop function if exists public.registrar_lista_espera(text, text, boolean, boolean);
create or replace function public.registrar_lista_espera(
  p_nome text,
  p_whatsapp text,
  p_aceitou_regulamento boolean default false,
  p_opt_in_whatsapp boolean default false,
  p_instagram text default null,
  p_origem text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nome text := trim(coalesce(p_nome, ''));
  v_norm text := public.whatsapp_normalizado(p_whatsapp);
  v_instagram text := public.instagram_normalizado(p_instagram);
  v_autorizou boolean := coalesce(p_opt_in_whatsapp, false);
  v_id uuid;
begin
  if char_length(v_nome) < 3 or char_length(v_nome) > 120 then
    return jsonb_build_object('ok', false, 'erro', 'nome');
  end if;
  if v_norm !~ '^[1-9]{2}9[0-9]{8}$' then
    return jsonb_build_object('ok', false, 'erro', 'whatsapp');
  end if;
  if v_instagram is null and trim(coalesce(p_instagram, '')) <> '' then
    return jsonb_build_object('ok', false, 'erro', 'instagram');
  end if;
  if p_origem is not null and not v_autorizou then
    return jsonb_build_object('ok', false, 'erro', 'autorizacao');
  end if;

  if exists (select 1 from public.leads where dedupe_whatsapp and whatsapp_normalizado = v_norm) then
    return jsonb_build_object('ok', true, 'status', 'recebido');
  end if;

  insert into public.leads (
    nome, email, whatsapp, whatsapp_normalizado, status, dedupe_whatsapp, plano_interesse, cpf, user_id
  ) values (
    v_nome, null, trim(p_whatsapp), v_norm, 'lista_espera', true, null, null, null
  ) returning id into v_id;

  insert into public.crm_contatos (lead_id, instagram, origem)
  values (
    v_id, v_instagram,
    case when p_origem in ('site', 'sorteio-instagram', 'instagram', 'anuncio', 'parceiro', 'clinica')
         then p_origem else 'site' end
  );

  if v_autorizou then
    insert into public.consentimentos (lead_id, tipo, aceito, texto_aceito, versao, origem)
    values (
      v_id, 'whatsapp_opt_in', true,
      public.texto_consentimento(case when p_origem is null then 'whatsapp_opt_in' else 'whatsapp_lista' end),
      public.versao_regulamento(), 'lista_espera'
    );
  end if;

  return jsonb_build_object('ok', true, 'status', 'recebido');
exception
  when unique_violation then
    return jsonb_build_object('ok', true, 'status', 'recebido');
end;
$$;

create or replace function public.atualizar_contato(
  p_lead_id uuid,
  p_etapa text,
  p_motivo text,
  p_observacoes text,
  p_ultimo_contato date,
  p_instagram text,
  p_origem text,
  p_ator uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes public.crm_contatos%rowtype;
  v_instagram text := public.instagram_normalizado(p_instagram);
  v_observacoes text := nullif(trim(coalesce(p_observacoes, '')), '');
begin
  if p_ator is null then raise exception 'ator_obrigatorio'; end if;
  perform 1 from public.leads where id = p_lead_id;
  if not found then raise exception 'contato_inexistente'; end if;
  if p_etapa is null or p_etapa not in ('na_lista', 'conversando', 'assinou', 'agora_nao') then
    raise exception 'etapa_invalida';
  end if;
  if p_etapa = 'agora_nao' and coalesce(p_motivo, '') not in ('preco', 'tempo', 'medo', 'saiu', 'outro') then
    raise exception 'motivo_do_agora_nao';
  end if;
  if p_origem is null or p_origem not in ('site', 'sorteio-instagram', 'instagram', 'anuncio', 'parceiro', 'clinica') then
    raise exception 'origem_invalida';
  end if;
  if v_instagram is null and trim(coalesce(p_instagram, '')) <> '' then raise exception 'instagram_invalido'; end if;
  if char_length(v_observacoes) > 1000 then raise exception 'anotacao_longa'; end if;
  if p_ultimo_contato > public.hoje_do_clube() then raise exception 'data_futura'; end if;

  select * into v_antes from public.crm_contatos where lead_id = p_lead_id for update;

  insert into public.crm_contatos as ficha (
    lead_id, instagram, origem, etapa, motivo_agora_nao, observacoes, ultimo_contato_em, atualizado_por
  ) values (
    p_lead_id, v_instagram, p_origem, p_etapa,
    case when p_etapa = 'agora_nao' then p_motivo end, v_observacoes, p_ultimo_contato, p_ator
  )
  on conflict (lead_id) do update
    set instagram = excluded.instagram,
        origem = excluded.origem,
        etapa = excluded.etapa,
        motivo_agora_nao = excluded.motivo_agora_nao,
        observacoes = excluded.observacoes,
        ultimo_contato_em = excluded.ultimo_contato_em,
        atualizado_em = now(),
        atualizado_por = excluded.atualizado_por;

  -- As observações são texto livre sobre a pessoa. Ficam só na ficha, não na auditoria.
  insert into public.auditoria (ator, acao, entidade, entidade_id, antes, depois)
  values (
    p_ator, 'contato_atualizado', 'contato', p_lead_id,
    jsonb_build_object('etapa', v_antes.etapa, 'motivo', v_antes.motivo_agora_nao, 'ultimo_contato_em', v_antes.ultimo_contato_em),
    jsonb_build_object('etapa', p_etapa, 'motivo', case when p_etapa = 'agora_nao' then p_motivo end, 'ultimo_contato_em', p_ultimo_contato)
  );

  return jsonb_build_object('ok', true, 'lead_id', p_lead_id, 'etapa', p_etapa);
end;
$$;

-- ---------------------------------------------------------------------------
-- 9) Permissões. O padrão do Supabase libera função nova para visitante e conta logada; aqui não.
-- ---------------------------------------------------------------------------
revoke all on function public.versao_regulamento() from public, anon, authenticated;
revoke all on function public.valor_em_reais(numeric) from public, anon, authenticated;
revoke all on function public.hoje_do_clube() from public, anon, authenticated;
revoke all on function public.meses_pagos(uuid) from public, anon, authenticated;
revoke all on function public.mensalidades_em_dia(uuid, date) from public, anon, authenticated;
revoke all on function public.atualizar_em_dia(uuid, date) from public, anon, authenticated;
revoke all on function public.fase_do_credito(uuid, date) from public, anon, authenticated;
revoke all on function public.criar_grupo(text, uuid) from public, anon, authenticated;
revoke all on function public.iniciar_grupo(uuid, int[], date, uuid) from public, anon, authenticated;
revoke all on function public.cancelar_reserva(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.aplicar_sorteio(uuid, date, uuid[], uuid) from public, anon, authenticated;
revoke all on function public.instagram_normalizado(text) from public, anon, authenticated;
revoke all on function public.atualizar_contato(uuid, text, text, text, date, text, text, uuid) from public, anon, authenticated;

revoke all on function public.adesao_aberta() from public;
grant execute on function public.adesao_aberta() to anon, authenticated;
revoke all on function public.registrar_lista_espera(text, text, boolean, boolean, text, text) from public;
grant execute on function public.registrar_lista_espera(text, text, boolean, boolean, text, text) to anon, authenticated;
revoke all on function public.reservar_cota(text, text, text, text, boolean, boolean, text) from public, anon;
grant execute on function public.reservar_cota(text, text, text, text, boolean, boolean, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.criar_grupo(text, uuid) to service_role;
    grant execute on function public.iniciar_grupo(uuid, int[], date, uuid) to service_role;
    grant execute on function public.cancelar_reserva(uuid, text, uuid) to service_role;
    grant execute on function public.aplicar_sorteio(uuid, date, uuid[], uuid) to service_role;
    grant execute on function public.atualizar_em_dia(uuid, date) to service_role;
    grant execute on function public.atualizar_contato(uuid, text, text, text, date, text, text, uuid) to service_role;
    grant select on public.crm_contatos to service_role;
  end if;
end $$;

notify pgrst, 'reload schema';
