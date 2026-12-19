# Mylla Acessórios

E-commerce de acessórios feito com React, Node.js, TypeScript e PostgreSQL.
Projeto de portfólio construído em etapas.

## Funcionalidades

**Cliente**

- Cadastro e login (sessão em cookie seguro) e "Esqueci minha senha" com link por e-mail
- Links bonitos no WhatsApp/Instagram: em produção a API escreve no `index.html` o título, o
  preço, a descrição e a foto de cada produto (Open Graph, ver `apps/api/src/page-meta.ts`)
- Página inicial: banner de destaque editável no painel (foto, textos e link só para páginas da
  loja) e fileira de destaques (marcados no produto; sem nenhum, os mais vendidos).
  Seção "Novidades" montada no painel: peça nova entra no topo sozinha; a vendedora tira
  (ex.: as esgotadas), põe e ordena
- Google: `/sitemap.xml` (produtos e categorias), `/robots.txt`, dados estruturados de produto
  (preço e estoque, schema.org), `noindex` nas páginas pessoais, 404 para produto que saiu e a
  tag do Search Console pela variável `GOOGLE_SITE_VERIFICATION` (ver `apps/api/src/seo.ts`)
- Minha conta: dados pessoais, vários endereços com preenchimento pelo CEP (ViaCEP), troca de
  e-mail e senha, exclusão da conta (LGPD)
- Vitrine: busca, filtro por categoria, ordenação, página do produto com fotos e escolha de
  cor / tamanho / modelo com a disponibilidade de cada opção
- Sacola (guardada no navegador) com preços e estoque conferidos pela API e "Calcular frete" pelo
  CEP (PAC e SEDEX dos Correios pelo Melhor Envio, ou o frete fixo enquanto ele não está ligado),
  mais "Motoboy / Uber — a combinar" nas cidades atendidas pela loja
- Checkout: escolha do endereço e da forma de entrega, CPF opcional (a loja não emite nota fiscal), pedido com número a
  partir de #1001
- Meus pedidos: lista e detalhe de cada pedido (com a etiqueta "Frete a definir" e um aviso
  enquanto a loja ainda vai informar o frete do motoboy)
- WhatsApp do vendedor: enviar o orçamento da sacola, pedir um produto direto da página dele ou
  só conversar (botão flutuante em todas as páginas da loja)

**Administração**

- Produtos com preço promocional, peso (para o frete), variações com estoque próprio, várias fotos (envio, ordem e
  exclusão) e ativo/inativo
- Categorias
- Lista de clientes (só leitura, com CPF mascarado)
- Pedidos: busca, filtro por situação, detalhe e botões para mudar a situação (pago, em
  preparação, enviado com código de rastreio, entregue ou cancelado), com o histórico de cada
  mudança
- Controle da loja no painel: **Relatórios** (faturamento, vendas, ticket médio e peças com
  comparação ao período anterior, gráfico por dia/mês, mais vendidos, clientes que mais compram,
  categorias, onde vendeu, formas de pagamento e o caixa: entrou, saiu e saldo), **Vendas por fora**
  (Instagram, WhatsApp, pessoalmente, feira: baixam o estoque; excluir devolve), **Compras e gastos**
  (compra de mercadoria soma no estoque; gastos como embalagem e frete) e **clientes cadastradas pela
  vendedora**, com o histórico de compras de cada cliente (site + por fora). Ver
  `apps/api/src/modules/sales/`
- Aviso automático para a vendedora no WhatsApp (CallMeBot) a cada pedido novo, pagamento
  aprovado ou pagamento para conferir, só com número, primeiro nome, peças e valor; nunca atrapalha
  a compra se falhar. Situação e "Enviar mensagem de teste" em Configurações (ver
  `apps/api/src/lib/seller-notifier.ts` e as variáveis `SELLER_WHATSAPP`/`CALLMEBOT_API_KEY`).
  O mesmo aviso vai também por e-mail como reserva (Resend: `RESEND_API_KEY`/`SELLER_EMAIL`)
- Pedidos com motoboy: aviso no Resumo do painel, etiqueta e filtro "Frete a definir" na lista e
  cartão para informar o valor da corrida (só depois disso o pedido pode ser pago)
- Configurações: frete grátis (ligar/desligar e a partir de quanto), valor do frete fixo e entrega
  por motoboy/Uber com as cidades atendidas

**Próximas etapas:** pagamento (Pix e cartão) na tela, cupons e avaliações. Os pedidos já
nascem com a situação "Aguardando pagamento" e guardam uma cópia dos dados da compra, prontos
para essas etapas.

## Stack

| Camada   | Tecnologias                                                |
| -------- | ---------------------------------------------------------- |
| Front    | React 19, TypeScript, Vite, Tailwind CSS                   |
| Back     | Node.js, Express, TypeScript, Zod                          |
| Banco    | PostgreSQL (Docker) + Prisma                               |
| Monorepo | npm workspaces (`apps/web`, `apps/api`, `packages/shared`) |

## Pré-requisitos

- Node.js 22 ou mais recente
- Docker Desktop (para o PostgreSQL)

## Como rodar

```bash
# 1. Instalar dependências (na raiz do projeto)
npm install

# 2. Criar o arquivo de ambiente da API e trocar o JWT_SECRET
cp apps/api/.env.example apps/api/.env

# 3. Subir o banco (Docker Desktop precisa estar aberto)
npm run db:up

# 4. Criar as tabelas e popular com dados de exemplo
npm run db:migrate
npm run db:seed

# 5. Rodar API e front juntos
npm run dev
```

- Front: http://localhost:5173
- API: http://localhost:3333/api/health

> O PostgreSQL do Docker fica na porta **5433** do seu computador (e não na 5432 padrão),
> para não conflitar com um PostgreSQL instalado diretamente no Windows.

### Usuários de teste (criados pelo seed)

| Perfil  | E-mail                | Senha                                       |
| ------- | --------------------- | ------------------------------------------- |
| Admin   | `admin@mylla.com.br`  | definida em `SEED_ADMIN_PASSWORD` no `.env` |
| Cliente | `cliente@exemplo.com` | `Cliente@12345`                             |

O seed também cria 4 categorias e 12 produtos com variações (cor, tamanho, modelo) e
imagens de exemplo. Pode ser rodado várias vezes sem duplicar dados.

## Scripts úteis (na raiz)

| Comando              | O que faz                                                  |
| -------------------- | ---------------------------------------------------------- |
| `npm run dev`        | Sobe API e front juntos                                    |
| `npm run db:up`      | Sobe o PostgreSQL no Docker                                |
| `npm run db:down`    | Para o PostgreSQL                                          |
| `npm run db:migrate` | Cria/aplica migrations (depois de mudar o `schema.prisma`) |
| `npm run db:seed`    | Popula o banco com dados de exemplo                        |
| `npm run db:reset`   | ⚠️ Apaga o banco, recria do zero e roda o seed             |
| `npm run db:studio`  | Abre o Prisma Studio para ver e editar os dados            |
| `npm test`           | Roda os testes automatizados (API e front)                 |
| `npm run typecheck`  | Verifica os tipos de todos os pacotes                      |
| `npm run lint`       | Roda o ESLint                                              |
| `npm run format`     | Formata o código com Prettier                              |

## Estrutura

```
apps/api         API REST (Express)
apps/web         Front-end (React)
packages/shared  Schemas de validação e tipos usados pelos dois lados
```

## Modelo de dados

O schema fica em [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma).

- **User** (perfil `CUSTOMER` ou `ADMIN`) tem vários **Address**.
- **Category** tem vários **Product**.
- **Product** guarda nome, descrição e preço e o peso de uma unidade (`weightGrams`, 50 g se não
  informado, usado no frete); tem várias **ProductImage** e várias
  **ProductVariant** (cor / tamanho / modelo). **O estoque fica na variante.**
  Um produto sem variações tem uma única variante "padrão".
- Preços são guardados em **centavos** (`4990` = R$ 49,90) para evitar erros de arredondamento.
- **Order** (pedido) pertence a um **User** e tem vários **OrderItem**. Os números começam em
  **#1001**. O pedido guarda uma **cópia** dos dados do momento da compra (nome e CPF do cliente,
  endereço, nome do produto, variação, SKU e preço): se o produto mudar de preço, a variação for
  removida ou a conta for excluída, o pedido continua mostrando exatamente o que foi comprado.
- Status do pedido: `AWAITING_PAYMENT` (aguardando pagamento) → `PAID` → `PREPARING` →
  `SHIPPED` → `DELIVERED`, ou `CANCELED`.
- Cada pedido tem um **prazo para pagar** (`expiresAt`, 24 horas por padrão, configurável em
  `ORDER_PAYMENT_WINDOW_HOURS`). Também guarda quando foi pago (`paidAt`) ou cancelado
  (`canceledAt`), e, depois de enviado, o código de rastreio (`trackingCode`, `shippedAt`) e a
  data da entrega (`deliveredAt`).
- **OrderEvent** (histórico do pedido): cada mudança de situação vira uma linha, com observação
  (a cliente também vê) e quem fez (`actorId`, o admin; vazio quando foi o sistema ou a própria
  cliente). Nascem no checkout ("Pedido recebido"), no pagamento aprovado, nos cancelamentos e em
  cada mudança feita pelo admin.
- **Payment** (pagamento) pertence a um **Order**: cada tentativa de pagamento no Mercado Pago
  vira um registro (um cartão recusado e depois um Pix aprovado são dois). O número do pagamento
  no Mercado Pago é único, então um aviso repetido nunca grava o mesmo pagamento duas vezes.
- Produto que já foi vendido **não pode ser excluído** (só desativado), para o histórico de
  vendas não perder a referência.

## API

Todas as respostas de erro têm o formato `{ "error": { "message": "...", "fields": { ... } } }`
(`fields` aparece quando a validação falha, com os erros de cada campo).

### Autenticação

| Método | Rota                 | Acesso  | O que faz                          |
| ------ | -------------------- | ------- | ---------------------------------- |
| POST   | `/api/auth/register` | Público | Cadastra um cliente e já faz login |
| POST   | `/api/auth/login`    | Público | Faz login (cliente ou admin)       |
| POST   | `/api/auth/logout`   | Público | Encerra a sessão (apaga o cookie)  |
| GET    | `/api/auth/me`       | Logado  | Devolve os dados do usuário logado |

**Como funciona a sessão:** no login, a API devolve um JWT dentro de um cookie `httpOnly`
(o JavaScript da página não consegue lê-lo, o que protege contra roubo por XSS) com
`SameSite=Lax` (não é enviado em requisições vindas de outros sites, o que protege contra CSRF).
O token guarda só o id do usuário e uma "versão de sessão"; o perfil (`CUSTOMER`/`ADMIN`) e
a versão são conferidos no banco a cada requisição pelos middlewares `requireAuth` e
`requireRole`. Ao trocar a senha ou excluir a conta, a versão muda e **todos os tokens antigos
deixam de valer** (em qualquer aparelho).

**Segurança no login:** senhas com hash argon2id; mensagem de erro igual para e-mail
inexistente e senha errada; no máximo 10 tentativas erradas de login (e 10 cadastros)
a cada 15 minutos por IP.

**Esqueci minha senha:** `POST /api/auth/forgot-password` responde sempre igual (não revela
quem tem conta) e manda um link que vale **1 hora e uma vez só**; no banco fica só o hash
SHA-256 do código, e o código vai depois do `#` no link (não aparece nos logs do servidor).
`POST /api/auth/reset-password` troca a senha, derruba as outras sessões e já deixa logada.
Os e-mails passam por `src/lib/mailer.ts`: em desenvolvimento **não são enviados, aparecem no
terminal da API** (é de lá que se copia o link). Em produção, eles saem pelo Resend quando
`RESEND_API_KEY` existe **e** o `MAIL_FROM` é de um domínio verificado no Resend (ex.:
`Mylla Acessórios <contato@myllaacessorios.com.br>`). Com o remetente de teste
(`onboarding@resend.dev`), o Resend só entrega ao dono da conta: aí `GET /api/auth/options`
devolve `passwordReset: false` e o site esconde o link (a tela /esqueci-senha manda para o
WhatsApp).

### Minha conta (todas exigem login)

| Método | Rota                    | O que faz                                                |
| ------ | ----------------------- | -------------------------------------------------------- |
| PATCH  | `/api/me`               | Atualiza nome, celular, CPF e data de nascimento         |
| PATCH  | `/api/me/email`         | Troca o e-mail (pede a senha atual)                      |
| PATCH  | `/api/me/password`      | Troca a senha (pede a atual) e derruba as outras sessões |
| DELETE | `/api/me`               | Exclui a conta (pede a senha atual) — LGPD               |
| GET    | `/api/me/addresses`     | Lista os endereços (o padrão primeiro)                   |
| POST   | `/api/me/addresses`     | Cria um endereço (máx. 10; o primeiro vira padrão)       |
| PUT    | `/api/me/addresses/:id` | Edita um endereço                                        |
| DELETE | `/api/me/addresses/:id` | Apaga um endereço (se era o padrão, outro assume)        |

O id do usuário sempre vem da sessão, nunca do corpo da requisição: ninguém consegue alterar
dados de outra pessoa. Endereço de outra pessoa responde `404`, como se não existisse.

**Exclusão de conta:** os dados pessoais são apagados ou anonimizados (nome vira
"Conta excluída", e-mail aleatório, CPF/celular/nascimento removidos, endereços apagados).
A linha do usuário continua existindo para que pedidos futuros não fiquem sem dono.

### Vitrine (pública)

| Método | Rota                  | O que faz                                          |
| ------ | --------------------- | -------------------------------------------------- |
| GET    | `/api/categories`     | Categorias que têm produtos ativos, com a contagem |
| GET    | `/api/products`       | Produtos ativos, paginados                         |
| GET    | `/api/products/:slug` | Página do produto (fotos e variações disponíveis)  |

Filtros de `/api/products`: `search` (nome ou descrição), `category` (slug), `sort`
(`newest`, `price_asc`, `price_desc`, `name`), `page` e `pageSize` (máx. 48). Valores inválidos
viram o padrão. A ordenação por preço usa o **preço de venda** (o promocional, se houver).
A vitrine não revela o estoque exato: só `inStock` e `lowStock` (3 unidades ou menos).

### Sacola (pública)

| Método | Rota              | O que faz                                                                  |
| ------ | ----------------- | -------------------------------------------------------------------------- |
| POST   | `/api/cart/quote` | Recebe `{ items: [{ variantId, quantity }] }` e devolve a sacola conferida |

A sacola fica guardada no navegador. Esta rota busca no banco o **preço atual** (o navegador
nunca manda preço) e o estoque, e devolve cada item com um status: `ok`, `reduced` (pediu mais do
que tem; a quantidade foi ajustada) ou `unavailable` (esgotado, desativado ou removido — não
entra no total). Limites: 30 produtos diferentes, 10 unidades por item. A rota também informa
`freeShippingFromCents` (a partir de quanto o frete é grátis, ou `null` se estiver desligado); o
frete vem da rota abaixo.

### Frete (público)

| Método | Rota                  | O que faz                                                              |
| ------ | --------------------- | ---------------------------------------------------------------------- |
| POST   | `/api/shipping/quote` | Recebe `{ cep, items }` e devolve as opções de entrega (preço e prazo) |

O preço vem do **Melhor Envio** (`apps/api/src/modules/shipping`), que cota o PAC e o SEDEX dos
Correios. A API oficial dos Correios exige contrato com CNPJ; o Melhor Envio aceita conta de
pessoa física, cotar é grátis, e os preços costumam ser menores que os do balcão.

- **A encomenda:** uma caixa de 16 x 11 x 4 cm (o mínimo dos Correios), com o peso das peças
  (`weightGrams` de cada produto) mais 100 g de embalagem. O valor declarado (seguro) é o
  subtotal. Peso e valor vêm sempre do banco, nunca do navegador.
- **Prazo:** o prazo da transportadora mais 1 dia útil para separar e postar.
- **Frete grátis:** a partir do valor definido pelo admin em `/api/admin/settings` (padrão
  R$ 199,00), **todas** as opções saem grátis: a loja paga. O admin também pode desligar o frete
  grátis.
- **Memória de 10 minutos:** a mesma sacola no mesmo CEP não é cotada de novo, então o preço não
  muda entre a sacola e a confirmação do pedido.
- **Sem o Melhor Envio configurado** (sem `MELHOR_ENVIO_TOKEN`), a loja usa o frete fixo: uma opção
  "Frete padrão" com o valor definido pelo admin (padrão R$ 15,00). Se o Melhor Envio estiver fora do ar,
  a rota responde 502 com uma mensagem amigável.

**Motoboy / Uber (entrega local):** ligado no painel, aparece como "Motoboy / Uber — a combinar",
sempre por último, só quando a cidade do CEP está na lista de cidades atendidas (comparando sem
acentos e maiúsculas). Na sacola a cidade vem do **ViaCEP** (guardada por 1 dia; se o ViaCEP não
responder, o motoboy só não aparece); no checkout vem do endereço escolhido. O pedido com motoboy
nasce com frete R$ 0 e `shippingPending: true`: **não vence** (sem prazo) e **não pode ser pago**
até o admin informar o valor em `PATCH /api/admin/orders/:number/shipping`. Aí o total é
atualizado, o prazo para pagar começa e o histórico registra o valor. Com frete grátis, o motoboy
já sai grátis e não fica pendente.

**Configurar:** crie uma conta em https://melhorenvio.com.br (para testar, use
https://sandbox.melhorenvio.com.br, que tem conta separada), gere um token de acesso no painel
(menu Integrações, com a permissão de cotação de fretes) e preencha no `apps/api/.env`:
`MELHOR_ENVIO_TOKEN`, `MELHOR_ENVIO_ENV` (`sandbox` ou `production`), `STORE_CEP` (de onde as
encomendas saem) e `MELHOR_ENVIO_CONTACT_EMAIL` (o Melhor Envio exige um e-mail de contato em cada
chamada). O token é um segredo: só no `.env`, nunca no GitHub.

### Pedidos (todas exigem login)

| Método | Rota                          | O que faz                                                                              |
| ------ | ----------------------------- | -------------------------------------------------------------------------------------- |
| POST   | `/api/orders`                 | Finaliza a compra: `{ items, addressId, cpf?, shippingOptionId?, expectedTotalCents }` |
| GET    | `/api/orders`                 | "Meus pedidos", do mais novo para o mais antigo (`?page=`)                             |
| GET    | `/api/orders/:number`         | Detalhe de um pedido do próprio cliente (de outra pessoa: 404)                         |
| POST   | `/api/orders/:number/payment` | Gera (ou reaproveita) o link de pagamento no Mercado Pago: `{ url }`                   |
| POST   | `/api/orders/:number/cancel`  | A cliente cancela um pedido ainda não pago (o estoque volta)                           |

Regras do checkout:

- **CPF opcional** (a loja não emite nota fiscal). Se o perfil ainda não tem e a cliente informa, ele vem no corpo e é salvo
  no perfil. CPF de outra conta é recusado (409).
- O **endereço** precisa ser do próprio cliente. O pedido guarda uma **cópia** do endereço, do
  nome, do e-mail e dos itens (nome, variação, preço): apagar o endereço ou mudar o preço depois
  não altera pedidos antigos.
- Tudo é **recalculado no banco**, dentro de uma transação. Se algum item mudou (preço, estoque,
  produto desativado) ou o total não bate com `expectedTotalCents` (o total que o cliente viu na
  tela), a resposta é **409 `CART_CHANGED`** e nada é gravado.
- **Frete:** `shippingOptionId` é a opção escolhida em `/api/shipping/quote` (ex.: `me-1`). A API
  cota de novo para o CEP do endereço de entrega (a memória de 10 minutos mantém o mesmo preço) e
  recusa com 409 se a opção sumiu. O `expectedTotalCents` precisa incluir esse frete. O pedido
  guarda o serviço (ex.: "Correios PAC") e o prazo prometido. Sem o Melhor Envio configurado, vale
  o frete fixo ("Frete padrão"), e o campo pode ficar vazio.
- **Baixa de estoque sem vender a mesma peça duas vezes:** cada variação só é descontada se
  `stock >= quantidade` no próprio `UPDATE` (atômico). Há testes com compras simultâneas da última
  unidade: uma passa, a outra recebe 409, e o estoque nunca fica negativo.
- O pedido nasce como **Aguardando pagamento**, com número a partir de **#1001**. Limite de 10
  pedidos a cada 15 minutos por cliente.

### Pagamento (Mercado Pago — Checkout Pro)

A cliente é levada para a página segura do Mercado Pago e paga com **Pix ou cartão** (boleto fica
de fora, porque leva dias para compensar). Os dados do cartão nunca passam pela loja.

- Toda a conversa com o Mercado Pago fica em `apps/api/src/modules/payments/mercado-pago.ts`.
- O link só é gerado para a **dona do pedido**, com o pedido **aguardando pagamento** e **dentro do
  prazo**. Ele vale até o fim do prazo e é guardado no pedido: clicar em "Pagar" de novo reaproveita
  o mesmo link.
- Sem `MERCADO_PAGO_ACCESS_TOKEN` no `.env`, a loja funciona, mas a rota responde 503 ("pagamento
  online ainda não disponível").
- **Em desenvolvimento (localhost)**, o link vai sem endereço de volta para a loja, porque o
  Mercado Pago não aceita `localhost`. Com o site no ar (`WEB_ORIGIN` com domínio de verdade), a
  cliente volta sozinha para o pedido depois de pagar.
- Limite de 20 links pedidos a cada 15 minutos por cliente.

**Avisos de pagamento (webhook)** — `POST /api/webhooks/mercadopago`:

1. Confere a **assinatura** (`x-signature`): HMAC-SHA256 com a assinatura secreta
   (`MERCADO_PAGO_WEBHOOK_SECRET`) do texto `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`. Sem
   assinatura válida, 401. Sem o segredo configurado, todos os avisos são recusados.
2. **Consulta o pagamento na API do Mercado Pago** (`GET /v1/payments/:id`). O conteúdo do aviso só
   diz qual pagamento consultar; a situação vem sempre da consulta.
3. Grava a tentativa em `Payment` (uma linha por pagamento) e, se **aprovado** com o **valor certo**,
   muda o pedido para **Pago**. Avisos repetidos não mudam nada.
4. Casos para o admin olhar (ficam registrados, o pedido não muda sozinho): valor pago diferente do
   pedido e pagamento aprovado depois de o pedido ser cancelado.

**Cancelamento automático:** a API verifica a cada 10 minutos (e ao iniciar) os pedidos cujo prazo
terminou, cancela e devolve as peças ao estoque (`apps/api/src/modules/orders/orders.cancel.ts`).
O cancelamento só acontece se o pedido ainda estiver "Aguardando pagamento", então nunca devolve o
estoque duas vezes, mesmo com cancelamentos ou pagamentos chegando ao mesmo tempo. Pedido com
pagamento **em análise** ganha 48 horas extras antes de ser cancelado. Quando a própria cliente
cancela, o link de pagamento do Mercado Pago também é desligado.

Os avisos só chegam com a API num endereço público (`API_PUBLIC_URL`, https). Em localhost eles não
chegam; a conferência na volta da cliente chega no passo de front.

### Administração (exigem perfil ADMIN)

Todas as rotas em `/api/admin` passam por `requireAuth` + `requireRole('ADMIN')` num único lugar
([admin.routes.ts](apps/api/src/modules/admin/admin.routes.ts)).

| Método | Rota                                      | O que faz                                                                             |
| ------ | ----------------------------------------- | ------------------------------------------------------------------------------------- |
| GET    | `/api/admin/categories`                   | Todas as categorias                                                                   |
| POST   | `/api/admin/categories`                   | Cria (o slug é gerado do nome)                                                        |
| PUT    | `/api/admin/categories/:id`               | Renomeia (o slug acompanha)                                                           |
| DELETE | `/api/admin/categories/:id`               | Apaga, só se estiver vazia                                                            |
| GET    | `/api/admin/products`                     | Lista, inclusive inativos (`status`, busca por SKU)                                   |
| GET    | `/api/admin/products/:id`                 | Produto completo, com estoque e SKUs                                                  |
| POST   | `/api/admin/products`                     | Cria produto com variações                                                            |
| PUT    | `/api/admin/products/:id`                 | Edita produto e a lista completa de variações                                         |
| DELETE | `/api/admin/products/:id`                 | Exclui produto e arquivos das fotos                                                   |
| POST   | `/api/admin/products/:id/images`          | Envia fotos (`multipart/form-data`, campo `images`)                                   |
| PUT    | `/api/admin/products/:id/images/order`    | Reordena as fotos (a primeira é a capa)                                               |
| DELETE | `/api/admin/products/:id/images/:imageId` | Apaga uma foto                                                                        |
| GET    | `/api/admin/customers`                    | Clientes (só leitura; `search`, `page`)                                               |
| GET    | `/api/admin/orders`                       | Pedidos (`search` = número, nome ou e-mail; `status`; `shippingPending=true`; `page`) |
| GET    | `/api/admin/orders/:number`               | Detalhe de um pedido (CPF mascarado)                                                  |
| PATCH  | `/api/admin/orders/:number/status`        | Muda a situação (`status`, `note` opcional; `trackingCode` ao enviar)                 |
| PATCH  | `/api/admin/orders/:number/shipping`      | Informa o valor do frete por motoboy (`{ shippingCents }`)                            |
| GET    | `/api/admin/settings`                     | Configurações da loja (valores padrão enquanto nada foi salvo)                        |
| PUT    | `/api/admin/settings`                     | Salva as configurações (todas de uma vez)                                             |

**Configurações da loja** (`StoreSettings`, uma linha só): frete grátis ligado ou desligado e a
partir de quanto, valor do frete fixo (usado sem o Melhor Envio) e a entrega por motoboy/Uber com
a lista de cidades atendidas. Mudou no painel, vale na hora para as próximas cotações; pedidos já
feitos não mudam.

**Categorias:** o nome não pode se repetir, ignorando maiúsculas e acentos ("Anéis" e "aneis"
são o mesmo nome).

**Clientes:** só visualização. Pela LGPD, a lista mostra o CPF mascarado (`***.982.247-**`) e
apenas a cidade do endereço padrão; data de nascimento e endereço completo não saem da API.

**Pedidos:** o admin vê o endereço de entrega, porque precisa dele para enviar, mas o CPF
continua mascarado. A situação só pode andar pelos caminhos permitidos (`ORDER_TRANSITIONS`, no
pacote `shared`):

| Situação atual       | Pode ir para                                    |
| -------------------- | ----------------------------------------------- |
| Aguardando pagamento | Pago (conferido à mão) ou Cancelado             |
| Pago                 | Em preparação ou Cancelado                      |
| Em preparação        | Enviado (exige código de rastreio) ou Cancelado |
| Enviado              | Entregue                                        |
| Entregue / Cancelado | — (situação final)                              |

Cancelar pelo painel devolve as peças ao estoque (pedido já enviado não pode mais ser cancelado,
porque as peças saíram). Marcar como pago ou cancelar também desliga o link de pagamento do
Mercado Pago. A mudança só é gravada se o pedido ainda estiver na situação que o admin viu: se o
pagamento chegou enquanto a página estava aberta, a API responde 409 e pede para recarregar, então
nada é feito em dobro.

**Variações:** cada produto tem de 1 a 100 variações (cor, tamanho, modelo, estoque). Não pode
haver duas com a mesma combinação. O SKU é opcional: se vier vazio, a API gera um legível
(`ANE-SOL-DOUR-16`). Na edição, a lista enviada é a lista completa: variações com `id` são
atualizadas, sem `id` são criadas e as que não vieram são removidas.

**Fotos:** JPG, PNG ou WebP, até 5 MB cada, 8 por envio, 10 por produto. Antes de salvar, a API
confere o conteúdo real do arquivo (não confia na extensão), corrige a rotação, reduz para no
máximo 1200px, converte para WebP e **remove os metadados** (que podem ter a localização GPS da
foto). Os arquivos ficam em `apps/api/uploads` (pasta configurável em `UPLOADS_DIR`), atrás da
interface `StorageService` — para usar Cloudinary/S3 no deploy, basta outra implementação.

## Front-end

| Página                       | Acesso       | O que tem                                                                         |
| ---------------------------- | ------------ | --------------------------------------------------------------------------------- |
| `/`                          | Público      | Início: destaque, categorias e novidades                                          |
| `/produtos`                  | Público      | Vitrine: busca, categorias, ordem e paginação                                     |
| `/produto/:slug`             | Público      | Produto: fotos, escolha da variação, relacionados                                 |
| `/sacola`                    | Público      | Sacola: quantidades, avisos de estoque, calcular frete pelo CEP e total           |
| `/finalizar`                 | Logado       | Checkout: endereço, forma de entrega, CPF (se faltar), itens e confirmação        |
| `/pedido-confirmado/:number` | Logado       | Confirmação com o número e o resumo do pedido                                     |
| `/entrar`                    | Só deslogado | Login                                                                             |
| `/cadastro`                  | Só deslogado | Cadastro de cliente                                                               |
| `/esqueci-senha`             | Só deslogado | Pede o link de nova senha por e-mail                                              |
| `/redefinir-senha#código`    | Público      | Cria a senha nova pelo link do e-mail                                             |
| `/minha-conta`               | Logado       | Meus dados (perfil)                                                               |
| `/minha-conta/pedidos`       | Logado       | Meus pedidos (lista paginada e detalhe de cada um)                                |
| `/minha-conta/enderecos`     | Logado       | Endereços, com preenchimento pelo CEP (ViaCEP)                                    |
| `/minha-conta/seguranca`     | Logado       | Trocar e-mail e senha, excluir conta                                              |
| `/admin`                     | Admin        | Resumo do painel (totais)                                                         |
| `/admin/produtos`            | Admin        | Produtos: busca, filtros e paginação                                              |
| `/admin/produtos/novo`       | Admin        | Cadastro de produto com variações                                                 |
| `/admin/produtos/:id`        | Admin        | Edição, fotos (envio e ordem) e exclusão                                          |
| `/admin/categorias`          | Admin        | Criar, renomear e excluir categorias                                              |
| `/admin/pedidos`             | Admin        | Pedidos: busca por número, nome ou e-mail e filtro por situação                   |
| `/admin/pedidos/:number`     | Admin        | Detalhe do pedido: mudar a situação, andamento, cliente, itens, entrega e valores |
| `/admin/clientes`            | Admin        | Lista de clientes (só leitura)                                                    |
| `/admin/configuracoes`       | Admin        | Frete grátis, frete fixo e motoboy/Uber com as cidades atendidas                  |
| `/privacidade`               | Público      | Política de privacidade (modelo — revise)                                         |

- **Rotas protegidas:** `RequireAuth`, `RequireAdmin` e `GuestOnly` (em `src/routes/guards.tsx`)
  redirecionam quem não pode ver a página. Isso é só conforto visual — a proteção real está na API.
- **Sessão:** guardada no cache do TanStack Query (`useSession()`), atualizada no login/logout.
- **Formulários:** React Hook Form validando com os mesmos schemas Zod da API (`@loja/shared`).
- **Vitrine:** a escolha de variação (cor/modelo/tamanho) fica em
  `src/features/catalog/variant-picker.ts`, separada da tela e testada. Opções sem estoque aparecem
  riscadas e a página mostra "Disponível", "Últimas unidades!" ou "Esgotado" — nunca o número exato.
  O botão "Adicionar à sacola" só fica ativo quando a opção escolhida tem estoque.
- **Sacola:** fica no `localStorage` (`src/features/cart/use-cart.ts`), sincronizada entre abas.
  A cada mudança, a API confere preços e estoque; se a loja tiver menos unidades do que o pedido,
  a quantidade é ajustada e o cliente vê o aviso. Dados corrompidos no navegador são descartados.
- **WhatsApp:** o número do vendedor e as mensagens ficam em `src/features/whatsapp/whatsapp.ts`
  (para trocar o número, mude `WHATSAPP_NUMBER`). Os links usam `https://wa.me/...` com o texto
  pronto; a mensagem é montada no navegador e nada passa pela API.
- **Checkout:** envia só variações, quantidades, endereço e o total que o cliente está vendo
  (`expectedTotalCents`). Se a API responder que algo mudou, o checkout confere a sacola de novo e
  mostra o novo total: o cliente nunca confirma um valor diferente do que viu. Depois da compra,
  a sacola é esvaziada.
- **Dinheiro:** a API trabalha em centavos; o admin digita "49,90" e `src/lib/money.ts` converte
  (sem `parseFloat`, para não ter erro de arredondamento).
- **Painel admin:** carregado sob demanda (lazy), num arquivo separado; filtros das listas ficam
  na URL (`?busca=anel&pagina=2`), então F5 e o botão voltar mantêm a busca.
- **Visual:** Tailwind com as cores da marca em `src/index.css` (`brand-50` … `brand-900`) e fontes
  servidas pelo próprio site (sem Google Fonts).

## Segurança e LGPD

| Risco                             | Como o projeto se protege                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vazamento de senha                | Hash argon2id; o `passwordHash` nunca é nem buscado nas consultas que vão para o front (`select` fixo)                                                 |
| Força bruta no login              | Limite de tentativas por IP; mensagem igual para e-mail inexistente e senha errada; tempo de resposta igual                                            |
| Roubo de sessão por XSS           | JWT em cookie `httpOnly` (o JavaScript não lê); React escapa todo texto; nenhum `innerHTML`                                                            |
| CSRF (outro site agindo por você) | Cookie `SameSite=Lax` + a API recusa alterações com `Origin` diferente do site                                                                         |
| Acesso indevido                   | `requireAuth`/`requireRole` conferem usuário e perfil no banco a cada pedido; `/api/admin` protegido num lugar só                                      |
| Dados de outra pessoa             | O id do usuário vem sempre da sessão, nunca do corpo do pedido                                                                                         |
| Dados inválidos ou extras         | Tudo validado com Zod no back-end; campos desconhecidos (como `role`) são descartados                                                                  |
| Upload malicioso                  | Conteúdo real conferido com sharp, convertido para WebP, nome aleatório, sem metadados (GPS)                                                           |
| Preço adulterado no navegador     | O front nunca envia preço: a API busca tudo no banco e recusa o pedido se o total for diferente do que o cliente viu                                   |
| Vender a mesma peça duas vezes    | Baixa de estoque com `UPDATE ... WHERE stock >= quantidade` dentro da transação do pedido (testado com compras simultâneas)                            |
| Abuso de rotas públicas           | Limites: sacola 300 consultas e pedidos 10 por 15 minutos (pedidos contados por cliente, não por IP)                                                   |
| Aviso de pagamento falso          | Assinatura HMAC conferida em todo aviso; a situação do pagamento é sempre consultada na API do Mercado Pago; o pedido só vira "Pago" com o valor exato |
| Cache de dados pessoais           | `Cache-Control: no-store` em `/api/auth`, `/api/me`, `/api/orders` e `/api/admin`                                                                      |
| Cabeçalhos HTTP                   | helmet (CSP, `nosniff`, sem `X-Powered-By` etc.)                                                                                                       |
| Segredos                          | Só em variáveis de ambiente, validadas ao iniciar; em produção, o segredo de exemplo é recusado                                                        |

**LGPD:** o cadastro pede só nome, e-mail, senha e celular; CPF e nascimento são opcionais. O
cliente vê, corrige e exclui os próprios dados em "Minha conta". O admin vê os clientes só para
consulta, com CPF mascarado e sem endereço completo. A vitrine nunca mostra o estoque exato.

O CPF é opcional também na compra (a loja não emite nota fiscal). Cada pedido guarda uma
cópia do nome, CPF e endereço; ao excluir a conta, o cadastro é apagado, mas os pedidos ficam
registrados pelo prazo da legislação fiscal (base legal: cumprimento de obrigação legal). A tela de
exclusão de conta e a política de privacidade avisam isso.

**Pendências conhecidas:**

- O `npm audit` aponta uma falha no pacote `effect`, usado apenas pela ferramenta de linha de
  comando do Prisma (`prisma migrate`, `prisma generate`). Ela não roda dentro da API nem recebe
  dados dos visitantes, então não é explorável aqui. Será resolvida ao atualizar o Prisma quando
  ele adotar a versão corrigida (forçar com `npm audit fix --force` voltaria o Prisma para a
  versão 6, quebrando o projeto).

## Colocando no ar de graça (Render + Neon + Cloudinary)

Um serviço só no **Render** (a API entrega o site no mesmo endereço), o banco no **Neon** e as
fotos no **Cloudinary**, todos no plano grátis. A configuração do Render está em `render.yaml`.

> **Atenção ao plano grátis:** o serviço do Render "dorme" depois de 15 minutos sem visitas; a
> primeira visita depois disso demora cerca de 1 minuto. As chaves e senhas vão **só nos painéis**
> dos serviços, nunca no GitHub nem em conversas.

1. **Neon (banco):** crie a conta em https://neon.com (pode entrar com o GitHub) e um projeto com
   a região **AWS US East 1 (N. Virginia)**, perto do Render. Em "Connect", copie dois endereços:
   - com **Connection pooling ligado** (o endereço tem `-pooler`) → será o `DATABASE_URL`;
   - com **Connection pooling desligado** → será o `DIRECT_URL` (usado nas migrations).
2. **Cloudinary (fotos):** crie a conta em https://cloudinary.com. No painel (Settings → API Keys),
   copie a **API environment variable**, no formato `cloudinary://CHAVE:SEGREDO@NOME` → será o
   `CLOUDINARY_URL`.
3. **Render (site + API):** crie a conta em https://render.com entrando com o GitHub. Clique em
   **New → Blueprint**, escolha este repositório e confirme. O Render lê o `render.yaml` e pede os
   valores marcados como "preencher": cole o `DATABASE_URL`, o `DIRECT_URL` e o `CLOUDINARY_URL`,
   e escolha o `SEED_ADMIN_EMAIL` e uma `SEED_ADMIN_PASSWORD` forte (é o login do painel admin).
   Os opcionais (Melhor Envio e Mercado Pago) podem ficar em branco.
4. Espere o primeiro deploy (alguns minutos). Na inicialização, as migrations são aplicadas e o
   admin é criado; depois disso o site abre em `https://<nome>.onrender.com`.
5. **Primeiros passos na loja:** entre com o admin, cadastre categorias e produtos (com fotos) e
   confira as **Configurações** do frete. A cada `git push` na `main`, o Render publica de novo.

O endereço do site vem do Render (`RENDER_EXTERNAL_URL`) e vira o `WEB_ORIGIN`/`API_PUBLIC_URL`
automaticamente. Com um domínio próprio, preencha `WEB_ORIGIN` e `API_PUBLIC_URL` com ele.
Aí quem abrir o endereço antigo (`*.onrender.com`) é redirecionado para o domínio, na mesma
página (a API em `/api` continua respondendo nos dois).

## Colocando em produção (checklist)

**Build:** `npm run build -w @loja/api` gera `apps/api/dist/server.js` (configurado em
`apps/api/tsup.config.ts`; o pacote `@loja/shared` entra junto no arquivo) e
`npm run build -w @loja/web` gera o site em `apps/web/dist`. Para rodar a API já compilada:
`npm start -w @loja/api`.

- [ ] `NODE_ENV=production` — ativa o cookie `secure` e as checagens extras
- [ ] `JWT_SECRET` aleatório e longo (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
- [ ] `WEB_ORIGIN` com o endereço `https://` do site
- [ ] `TRUST_PROXY=1` se a API estiver atrás de um proxy (Render, Railway, Nginx...)
- [ ] `SEED_ADMIN_PASSWORD` forte; em produção o seed cria **só o admin** (sem dados de exemplo)
- [ ] `npm run db:deploy -w @loja/api` para aplicar as migrations (nunca `db:migrate`/`db:reset`)
- [ ] Fotos: `CLOUDINARY_URL` (formato `cloudinary://CHAVE:SEGREDO@NOME`, copiado do painel do
      Cloudinary). Sem ela, as fotos vão para a pasta `UPLOADS_DIR`, que em muitas hospedagens
      (como o Render grátis) é apagada a cada deploy. Fotos antigas da pasta local não são copiadas
- [ ] `WEB_DIST_DIR=../web/dist`: a própria API entrega o site (mesmo endereço, sem CORS). Páginas
      como `/produtos` recebem o `index.html`; `/assets` tem cache longo e o `index.html`, nenhum
- [ ] Revisar a política de privacidade (`/privacidade`), que é um modelo
- [ ] Frete: `MELHOR_ENVIO_TOKEN` de produção, `MELHOR_ENVIO_ENV=production`, `STORE_CEP` e
      `MELHOR_ENVIO_CONTACT_EMAIL`; conferir o peso dos produtos no painel

## Testes

Os testes da API ficam em `apps/api/tests` e usam **Vitest** + **Supertest** (que faz requisições
HTTP para a API sem precisar subir o servidor). Eles rodam num banco separado, `loja_test`,
criado automaticamente no mesmo PostgreSQL do Docker — seus dados de desenvolvimento não são tocados.
No front, o Vitest testa as funções delicadas: conversão de dinheiro, escolha de variação, regras
da sacola e do checkout (arquivos `*.test.ts` em `apps/web/src`).

Alguns testes importantes: compras simultâneas da última unidade (só uma passa e o estoque nunca
fica negativo), pedido recusado quando o preço muda, cliente sem acesso ao pedido de outra pessoa
e CPF sempre mascarado no painel.

```bash
npm run db:up   # o banco precisa estar rodando
npm test
```
