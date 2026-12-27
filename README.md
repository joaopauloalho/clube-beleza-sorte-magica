# Clube Uniquas

Aplicação do clube: página inicial, lista de espera, adesão, regulamento, área da integrante e painel de operação. O visual segue o sistema de marca Uniquas: cores e tokens em `src/index.css`, logotipo em `src/components/Logo.tsx`, arquivos de marca em `public/brand` e fontes Instrument Serif (títulos, só no peso normal) e Inter (texto). A Vercel publica o `main` deste repositório em https://clube-beleza-sorte-magica.vercel.app. Não faça merge sem querer: o merge entra no ar.

O projeto Supabase é só o `ooyyenjndsaptlxidgko`. Não use o projeto `pvkrwjryvwsfwaxougyy`.

## O modelo

| | Radiante | Suprema |
| --- | --- | --- |
| Mensalidade | 12 de R$ 99 | 12 de R$ 149 |
| Crédito ao ser sorteada | R$ 1.500 | R$ 2.400 |
| Desconto de membro | 15% | 20% |
| Presente de boas-vindas | Peeling | Microagulhamento |

- Um grupo por vez, com até 50 vagas e os dois planos misturados. Pode começar com 12 pessoas ou mais, e o calendário se ajusta ao tamanho real.
- Com 50 integrantes, são 5, 5, 4, 5, 4, 5, 4, 5, 4, 5 e 4 sorteadas do mês 1 ao mês 11. O mês 12 só tem mensalidade.
- Mensalidade no dia 5 e sorteio no dia 10. "Em dia" é calculado pelos pagamentos na hora de sortear, de usar o crédito e de mostrar a tela.
- O crédito inteiro pode ser usado a partir do dia do sorteio. O prazo é um só para o grupo: até 1 ano depois do primeiro sorteio. As mensalidades e os sorteios terminam em 12 meses.

Os valores ficam em `src/lib/plans.ts`, os textos em `src/lib/copy.ts` e `src/lib/regulamento.ts`, e a regra do crédito em `src/lib/regra-credito.ts`. O banco aplica as mesmas regras e grava o texto do aceite. Os testes comparam os dois lados: mudou um valor, um prazo ou um texto de aceite, crie uma migration na mesma entrega.

## Do link do direct ao primeiro sorteio

1. **Lista de espera.** O link do direct do sorteio é `https://clube-beleza-sorte-magica.vercel.app/lista-espera?origem=sorteio-instagram`. As outras origens aceitas são `instagram`, `anuncio`, `parceiro` e `clinica`; qualquer outra vira `site`. Não coloque nome nem telefone no link. Os links prontos ficam no painel, na aba Lista de espera.
2. **Conversas.** Na mesma aba, cada contato tem origem, etapa (na lista, conversando, assinou, agora não), motivo, observações, Instagram e data do último contato, com filtros, botão do WhatsApp e planilha.
3. **Abrir as vagas.** Painel, aba Grupos, "Abrir vagas". Antes disso, `/adesao` avisa que as vagas estão fechadas e leva para a lista. Depois, a página inicial passa a oferecer a vaga sozinha. Para vender primeiro para a lista, mande o link `/adesao` por WhatsApp antes de anunciar.
4. **Iniciar o grupo.** Painel, aba Grupos, "Iniciar grupo", a partir de 12 pessoas. Você escolhe a data do primeiro sorteio, as vagas fecham e o calendário nasce ali.
5. **Todo mês.** Aba Pagamentos: marque quem pagou. Aba Sorteios, a partir do dia 5: confira os pagamentos e, na data do sorteio, sorteie. Se um pagamento mudar a situação de alguém depois da conferência, o banco recusa o sorteio até você refazer a conferência.

## Desenvolvimento

```sh
npm install
cp .env.example .env.local
npm run dev
npm test
npm run build
```

O Vite sobe em http://localhost:8080. A lista de espera funciona só com a URL e a chave anon do Supabase. Ela não chama a AbacatePay.

`npm test` também aplica todas as migrations em um Postgres em memória (PGlite) e exercita adesão, ciclo de 12 meses, crédito e permissões. Não precisa de Docker e nunca fala com o projeto de produção.

## Variáveis

Nada de segredo no código nem no navegador. Chave de serviço e chave da AbacatePay ficam só na Vercel, sem prefixo `VITE_`.

| Variável | Onde | O que é |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | navegador | `https://ooyyenjndsaptlxidgko.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | navegador | chave anon/publishable desse projeto |
| `SUPABASE_URL` | servidor | a mesma URL |
| `SUPABASE_SERVICE_ROLE_KEY` | servidor | chave service role |
| `ABACATEPAY_API_KEY` | servidor | chave **v2** de **devMode** |
| `ABACATEPAY_WEBHOOK_SECRET` | servidor | segredo de 32 caracteres ou mais, definido ao criar o webhook |
| `ABACATEPAY_PIX_AUTOMATICO_ENABLED` | servidor | `true` só depois que o Pix Automático estiver liberado. Qualquer outro valor, inclusive vazio, deixa a cobrança desligada |
| `APP_URL` | servidor | URL pública, sem barra no final |
| `ABACATE_PAY_API_KEY` | ambiente do Cursor | a mesma chave v2 de devMode, para o MCP. Não vai para a Vercel |

A base da API é `https://api.abacatepay.com/v2`, com `Authorization: Bearer`. Dev e produção usam a mesma URL. Quem decide o modo é a chave. Chave v1 não serve na v2. Se a resposta ou o evento não vier com `devMode: true`, o servidor recusa.

## Deploy na Vercel

1. O projeto já aponta para este repositório. Confira as variáveis acima em Production e Preview.
2. `vercel.json` reescreve qualquer rota fora de `/api` para `index.html`. As funções em `/api` continuam serverless.
3. Não coloque a service role nem a chave da AbacatePay em variável `VITE_`.
4. Um push no `main` publica.
5. Se a entrega tem migration, aplique no banco **antes** do merge. A migration precisa manter o site que está no ar funcionando nesse intervalo.
6. A prévia de um PR usa o banco que estiver nas variáveis de Preview. Se for o de produção, ela mostra os planos e as vagas que estão lá, e não os da migration nova.

## Migrations

Histórico do projeto `ooyyenjndsaptlxidgko`, na ordem em que foi aplicado:

1. Tabelas iniciais de leads, planos, grupos, membros e o seed (maio/2026), mais CPF e checkout nas leads.
2. `20261110230000_papeis_e_fim_do_user_metadata.sql`
3. `20261110230100_tabelas_do_clube.sql`
4. `20261110230200_funcoes_rls_e_planos.sql`
5. `20261111040200_credito_suprema_1700.sql`
6. `20261115120000_calendario_baixa_manual_credito.sql`
7. `20261125143000_credito_uso_grupos_regulamento.sql`
8. `20261226120000_consentimento_sem_pendencias.sql`
9. `20261226180000_lancamento_50_vagas.sql`: o modelo descrito acima. Vai para o banco antes do merge desta entrega.

`20261111050000`, `20261111053000`, `20261111060000` e `20261111133000` nunca entraram no histórico. O efeito delas foi coberto pela 20261125143000 ou deixou de valer com os planos novos. Não aplique.

O que a migration de lançamento faz e não faz:

- Não há `UPDATE` nem `DELETE` em `public.leads`. Os cadastros antigos continuam como estão, inclusive o WhatsApp repetido: a coluna `dedupe_whatsapp` nasce `false` nas linhas que já existiam, e o índice único vale só onde ela é `true`.
- O formulário público nunca altera o cadastro de outra pessoa. Se o WhatsApp já existe, a resposta é a mesma de um cadastro novo e nada é sobrescrito.
- Os três planos antigos continuam guardados, com `ativo = false`. Preço novo é linha nova, então quem assinou antes continua ligada ao plano que contratou.
- A ficha de contato fica em `crm_contatos`, que só o operador lê. Toda escrita passa pelas rotas do painel.
- Cada conta lê só o cadastro ligado a ela. Ter o mesmo e-mail de um cadastro antigo não basta mais.
- Para voltar atrás, desative as duas linhas novas de planos, reative as três antigas e publique o deploy anterior.

Papel de admin ou operador, com o uuid de Authentication → Users:

```sql
insert into public.user_roles (user_id, role)
values ('00000000-0000-0000-0000-000000000000', 'admin');
```

`operador` também entra no painel. O papel não vem de `user_metadata`. Sem a linha, a pessoa não entra no painel mesmo que edite o próprio metadata.

## AbacatePay, só teste

Pix Automático precisa estar habilitado na conta, também no modo de teste. Enquanto não estiver, deixe `ABACATEPAY_PIX_AUTOMATICO_ENABLED` fora de `true`. A adesão termina na reserva da vaga, ninguém é cobrado pelo site, e os pagamentos entram à mão na aba Pagamentos.

Quando a flag estiver `true` e o operador tiver iniciado o grupo, a integrante autoriza o Pix Automático na área dela:

1. Na primeira vez, o servidor cria um produto por plano, com `cycle: MONTHLY` e sem `trialDays`. O valor faz parte do identificador do produto, então o produto antigo nunca é reaproveitado com outro preço.
2. `POST /v2/subscriptions/create` com um único item, `methods: ["PIX"]`, `externalId`, `customerId`, `completionUrl` e `returnUrl`. Não envia cupom: cupom e `trialDays` não valem para PIX.
3. Isso cria um checkout (`bill_`). A assinatura (`subs_`) só existe depois do pagamento. O webhook `subscription.completed` é quem ativa.
4. A `retryPolicy` não é enviada. Na documentação, ela não se aplica ao Pix Automático, porque quem debita é o banco. O webhook ainda trata `max_payment_retries_exceeded` se o evento chegar.

Webhook: `https://SEU-DOMINIO/api/webhook/abacatepay?webhookSecret=SEU_SEGREDO`

Eventos: `subscription.completed`, `subscription.renewed`, `subscription.payment_failed`, `subscription.cancelled`.

O endpoint confere o segredo (`X-Webhook-Secret` ou `webhookSecret`) e a assinatura `X-Webhook-Signature` (HMAC-SHA256 com a chave pública da documentação, sobre o corpo cru). Evento repetido cai na chave primária de `webhook_eventos` e responde 200 sem processar de novo. `devMode` diferente de `true` responde 422 e não grava efeito. `subscription.payment_failed` cobre saldo insuficiente. `subscription.cancelled` cobre revogação no app do banco (`pix_automatic_authorization_refused`) e cancelamento depois das tentativas.

`POST /api/dev/simular-pagamento` chama `POST /v2/transparents/simulate-payment` e só segue se a resposta estiver em devMode. Serve para QR de checkout transparente, não para autorizar o Pix Automático. Exige papel de operador.

O checkout avulso antigo responde 410 e não chama a AbacatePay.

## MCP da AbacatePay

Há duas entradas em `.cursor/mcp.json`. Use uma. Com as duas ligadas, as ferramentas aparecem duplicadas.

**Local, como na documentação.** O caminho no JSON é `${workspaceFolder}/...`, que o Cursor resolve para absoluto. Caminho relativo quebra.

```sh
export ABACATE_PAY_API_KEY=   # chave v2 de devMode, fora do git
npm run mcp:abacatepay
```

O script clona https://github.com/AbacatePay/abacatepay-mcp em `tools/abacatepay-mcp` (gitignored) e roda `bun install`. O servidor `abacate-pay` executa `bun` com `tools/abacatepay-mcp/src/index.ts` e lê `ABACATE_PAY_API_KEY` do ambiente.

**Remoto, sem instalar.** O servidor `abacatepay` aponta para `https://mcp.abacatepay.com/mcp` e manda `Authorization: Bearer ${env:ABACATE_PAY_API_KEY}`. A chave também não fica no arquivo.

## O que o João ainda configura

Antes de abrir as vagas:

- **Envio de e-mails no Supabase.** A confirmação de e-mail está ligada. Sem um servidor de e-mail próprio, o Supabase só entrega mensagens para os membros do projeto, e quem é de fora não consegue criar conta (erro `email_address_not_authorized`). Há dois caminhos:
  1. Recomendado: configurar um servidor de e-mail próprio (SMTP) em Authentication, ajustar o limite por hora para o dia da abertura e incluir `https://clube-beleza-sorte-magica.vercel.app/**` nos endereços de retorno permitidos. O mesmo servidor serve depois para recuperar senha.
  2. Mais rápido: desligar "Confirm email". Qualquer pessoa passa a poder criar conta com um e-mail que não é dela, então a clínica confere cada reserva pelo WhatsApp antes de iniciar o grupo.
- **Papel de operador.** Inserir em `user_roles` quem mais vai usar o painel.

Antes de cobrar pelo site:

- Criar a chave v2 de devMode e colocá-la na Vercel (`ABACATEPAY_API_KEY`) e no ambiente local (`ABACATE_PAY_API_KEY` para o MCP).
- Pedir ao suporte da AbacatePay a liberação do Pix Automático, também no teste. Só então `ABACATEPAY_PIX_AUTOMATICO_ENABLED=true`.
- Criar o webhook v2 em devMode na URL acima, com os quatro eventos de assinatura.

O Lovable não deve sincronizar com este repositório: um sync recoloca o fluxo antigo por cima desta versão.

## Pendências no texto

O que ainda não foi decidido fica em `A_DEFINIR` (`src/lib/copy.ts`) e só aparece no painel do operador, nunca nas telas públicas nem na área da integrante: política de cancelamento, lista de serviços, gateway e tempo mínimo de CNPJ para Pix Automático, e liberação do Pix Automático na conta.
