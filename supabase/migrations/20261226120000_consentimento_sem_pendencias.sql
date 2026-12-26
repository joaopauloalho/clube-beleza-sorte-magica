-- Clube Uniquas. Só no projeto ooyyenjndsaptlxidgko. Não aplicar em pvkrwjryvwsfwaxougyy (Hub).
-- Tira os marcadores [A DEFINIR] do texto de aceite, igual a src/lib/copy.ts.
-- Aplicar junto com o deploy, para o texto gravado ser o mesmo que a pessoa leu.
-- Consentimentos já gravados não são reescritos.

create or replace function public.texto_consentimento(p_tipo text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_tipo
    when 'regulamento' then $texto$Aceito as regras publicadas do Clube Uniquas: grupo fechado de 24 pessoas no mesmo plano; cobrança somente por Pix Automático e somente quando o grupo completar 24 pessoas; todo mês 2 integrantes em dia são sorteadas; nos meses 4 e 8 há um sorteio extra, com 3 sorteadas, só entre quem está em dia; quem já foi sorteada não concorre de novo; quem para de pagar sai do sorteio; todas as integrantes em dia são sorteadas até o mês 11.$texto$
    when 'whatsapp_opt_in' then $texto$Aceito receber mensagens de WhatsApp sobre a minha participação no Clube Uniquas. Este aceite é opcional e separado do regulamento.$texto$
    else null
  end;
$$;
