# Estante Digital: loja de produtos digitais com pagamento Pix

[![CI](https://github.com/MateusTG/loja-digital-pagamentos/actions/workflows/ci.yml/badge.svg)](https://github.com/MateusTG/loja-digital-pagamentos/actions/workflows/ci.yml)

Aplicação full stack de uma loja de produtos digitais (e-books, cursos, templates). O cliente escolhe um produto, gera um **Pix** e acompanha o status do pagamento em tempo real. O acesso é liberado assim que o pagamento é confirmado.

O pagamento é integrado ao gateway **[Juntos Se Faz](https://www.juntosefaz.com.br/gateway)**, em ambiente de testes (sandbox), sem movimentar dinheiro real.

> Desafio técnico para a vaga de Desenvolvedor Full Stack Júnior.

**Aplicação hospedada:** não há deploy público. A aplicação roda localmente com um único comando via Docker Compose ([como executar](#como-executar)).

---

## Sumário

- [Objetivo](#objetivo)
- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Pré-requisitos](#pré-requisitos)
- [Como executar](#como-executar)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Gateway escolhido e integração](#gateway-escolhido-e-integração)
- [Arquitetura](#arquitetura)
- [API](#api)
- [Segurança](#segurança)
- [Testes](#testes)
- [Decisões técnicas e limitações](#decisões-técnicas-e-limitações)
- [Uso de inteligência artificial](#uso-de-inteligência-artificial)

---

## Objetivo

Oferecer uma experiência de compra simples para produtos digitais, em que o pagamento é o centro do fluxo:

1. o cliente cria a conta e escolhe um produto;
2. confirma a compra no checkout e gera a cobrança Pix no gateway;
3. vê o QR Code e o código "copia e cola", com contagem regressiva do prazo;
4. a tela acompanha o status automaticamente (pendente, pago, recusado, expirado ou cancelado);
5. o histórico guarda todas as transações, com a linha do tempo de cada pagamento.

## Funcionalidades

**Loja (front-end)**
- Vitrine responsiva com carregamento em esqueleto, estados de erro com "tentar novamente" e estado vazio.
- Cadastro e login com validação na hora (mesmas regras do back-end) e erros da API exibidos no campo certo.
- **Checkout**, o formulário que inicia a transação: dados do comprador, forma de pagamento (Pix), resumo e aceite dos termos.
- **Tela de status do pagamento**:
  - QR Code e Pix "copia e cola";
  - contagem regressiva até a expiração;
  - atualização automática a cada 4s (*polling*), que pausa quando a aba está em segundo plano;
  - linha do tempo dos eventos e cancelamento do Pix.
- Painel de **sandbox** para simular a aprovação ou a recusa do pagamento.
- **Meus pedidos**: histórico de transações com filtros por status e o total pago.
- Notificações (toasts), menu mobile, faixa de "ambiente de testes" e acessibilidade (`aria-live` no status, labels ligadas aos campos, foco visível).

**API (back-end)**
- Autenticação com JWT, com papéis `CUSTOMER` e `ADMIN`.
- Criação, consulta, listagem (histórico), cancelamento e simulação de pagamentos.
- **Webhook** assinado com HMAC para receber mudanças de status do gateway.
- Expiração automática do Pix (30 minutos, configurável).
- Administração de produtos (somente `ADMIN`), com exclusão lógica.
- Documentação **Swagger/OpenAPI** em `/docs`.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Front-end | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Zod, qrcode.react |
| Back-end | Node.js 22, TypeScript, Express 5, Zod, jsonwebtoken, helmet, express-rate-limit |
| Banco de dados | PostgreSQL 16, Prisma ORM 8 (*release candidate*) |
| Documentação | OpenAPI 3.1 + Swagger UI |
| Testes | Vitest, Supertest |
| CI | GitHub Actions |
| Infraestrutura | Docker (multi-stage), Docker Compose, nginx |

## Pré-requisitos

Versões usadas no desenvolvimento:

| Ferramenta | Versão |
|---|---|
| Node.js | v22.22.2 |
| npm | v10.9.7 |
| Docker | 29.9.3 |
| Docker Compose | 5.7.0 |
| Git | 2.56.1 |
| Prisma | v8 (RC), instalado pelo `npm install` |

Para rodar **só com Docker**, basta ter Docker e Docker Compose. Node.js e npm são necessários apenas para rodar fora do Docker e para executar os testes.

## Como executar

### Opção 1: Docker Compose (recomendado)

```bash
git clone https://github.com/MateusTG/loja-digital-pagamentos.git
cd loja-digital-pagamentos

cp .env.example .env
# Preencha no .env: POSTGRES_PASSWORD, JWT_SECRET, WEBHOOK_SECRET,
# SEED_ADMIN_PASSWORD e SEED_CUSTOMER_PASSWORD.
# Para gerar segredos:  openssl rand -hex 32

docker compose up --build
```

| Serviço | Endereço |
|---|---|
| Loja | http://localhost:8080 |
| Documentação da API (Swagger) | http://localhost:8080/docs |
| API (acesso direto) | http://localhost:3333 |

O Compose sobe quatro serviços, nesta ordem:
1. `db`: PostgreSQL, com healthcheck.
2. `migrate`: aplica as migrações e o seed, depois encerra.
3. `api`: só inicia depois que as migrações terminam com sucesso.
4. `web`: nginx servindo o React e encaminhando `/api` para a API.

**Contas de demonstração** criadas pelo seed (as senhas são as que você definiu no `.env`):

| E-mail | Papel | Senha |
|---|---|---|
| `cliente@loja.com` | CUSTOMER | valor de `SEED_CUSTOMER_PASSWORD` |
| `admin@loja.com` | ADMIN | valor de `SEED_ADMIN_PASSWORD` |

Também é possível criar uma conta nova pela tela de cadastro.

### Opção 2: localmente (desenvolvimento)

```bash
# 1. Banco de dados (somente o Postgres, via Docker)
cp .env.example .env              # e preencha POSTGRES_PASSWORD
docker compose up -d db

# 2. API
cd backend
cp .env.example .env              # preencha (a senha do banco deve ser a mesma do passo 1)
npm install
npm run db:migrate                # aplica as migrações
npm run db:seed                   # cria usuários e produtos de demonstração
npm run dev                       # http://localhost:3333 (Swagger em /docs)

# 3. Front-end (em outro terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                       # http://localhost:5173
```

Em desenvolvimento, o Vite encaminha `/api` para `localhost:3333` (proxy), então não há problema de CORS.

### Passo a passo para testar um pagamento

1. Entre com `cliente@loja.com`.
2. Escolha um produto e clique em **Comprar**.
3. No checkout, aceite os termos e clique em **Pagar com Pix**.
4. Na tela do pagamento, use **Simular pagamento aprovado** ou **Simular recusa**. A tela muda sozinha, com a notificação e o item na linha do tempo.
5. Veja o pedido em **Meus pedidos**.

## Variáveis de ambiente

Há três arquivos de exemplo. Nenhum segredo real é versionado.

| Arquivo | Uso |
|---|---|
| [`.env.example`](.env.example) | Docker Compose (raiz) |
| [`backend/.env.example`](backend/.env.example) | API rodando localmente |
| [`frontend/.env.example`](frontend/.env.example) | Front-end rodando localmente |

| Variável | Obrigatória | Descrição |
|---|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | sim | Credenciais e nome do banco. A API monta a conexão a partir delas. |
| `POSTGRES_HOST` / `POSTGRES_PORT` | não | Onde está o banco (`localhost:5435` localmente; no Docker, `db:5432`, definido pelo Compose). |
| `DATABASE_URL` | não | Alternativa às partes acima: URL completa de conexão (tem prioridade). |
| `JWT_SECRET` | sim | Chave de assinatura dos tokens (mínimo de 32 caracteres). |
| `JWT_EXPIRES_IN` | não | Validade do token (`1d` por padrão). |
| `GATEWAY_MODE` | não | `mock` (padrão, simulado localmente) ou `juntosefaz` (sandbox real). |
| `JUNTOSEFAZ_BASE_URL` | não | URL da API do gateway. |
| `JUNTOSEFAZ_TOKEN` | só se `GATEWAY_MODE=juntosefaz` | Token Bearer do Juntos Se Faz. |
| `WEBHOOK_SECRET` | sim | Chave do HMAC que assina os webhooks (mínimo de 32 caracteres). |
| `CORS_ORIGIN` | não | Origens permitidas, separadas por vírgula. |
| `PAYMENT_EXPIRATION_MINUTES` | não | Prazo do Pix pendente (30 por padrão). |
| `SEED_ADMIN_PASSWORD` / `SEED_CUSTOMER_PASSWORD` | sim (seed) | Senhas das contas de demonstração. |
| `VITE_API_PROXY_TARGET` | não | (front, dev) Para onde o Vite encaminha `/api`. |
| `VITE_API_URL` | não | (front) URL absoluta da API, se ela estiver em outra origem. |

Todas as variáveis da API são **validadas na inicialização** com Zod ([`env.ts`](backend/src/config/env.ts)). Se faltar alguma, a API não sobe e mostra o nome da variável, nunca o valor.

Os segredos chegam aos containers pelo `env_file` (o `.env`, que não é versionado). O `docker-compose.yml` não contém nenhuma senha, nem como referência `${...}`: a URL do banco é montada em código ([`database-url.ts`](backend/src/config/database-url.ts)). Assim, nenhum arquivo versionado tem o formato `usuario:senha@host`, que scanners de segredos como o GitGuardian acusam.

## Gateway escolhido e integração

**Gateway:** [Juntos Se Faz](https://www.juntosefaz.com.br/gateway). A documentação pública está em [/gateway/docs](https://www.juntosefaz.com.br/gateway/docs).

### Como a API do gateway funciona

- **Base URL (staging):** `https://www.juntosefaz.com.br/gateway/api/v1`
- **Autenticação:** header `Authorization: Bearer <token>`.
- **Criar cobrança:** `POST /payments` com `{ amount, currency, reference, method: "pix" }`. O valor vai em **reais**.
- **Consultar:** `GET /payments/:id`.
- **Ações do sandbox:** `POST /payments/:id/approve | decline | cancel`.
- **Status:** `pending`, `approved`, `declined`, `failed`, `cancelled` (com dois "L"), `refunded` e `expired`.
- **Erros:** 401 `invalid_token`, 422 `invalid_amount`, 429 (limite de 120 req/min) e 503 `sandbox_unavailable`.

### Como a integração foi feita

A aplicação conversa com o gateway por uma **interface** ([`payment.gateway.ts`](backend/src/gateways/payment.gateway.ts)). Os services de negócio não sabem qual gateway está por trás (padrão *Adapter*):

```
PaymentService ──> PaymentGateway (interface)
                     ├── JuntosSeFazGateway   (HTTP real, GATEWAY_MODE=juntosefaz)
                     └── MockGateway          (simulado, GATEWAY_MODE=mock)
```

O [`JuntosSeFazGateway`](backend/src/gateways/juntosefaz.gateway.ts):
- Envia o token **somente no header** e nunca o registra nos logs.
- Converte **centavos → reais**. Internamente todo valor é inteiro em centavos, para evitar erros de ponto flutuante.
- Aplica **timeout de 10s** (`AbortSignal.timeout`) e traduz cada falha num erro padronizado:

  | Situação | Resposta da nossa API |
  |---|---|
  | Gateway responde 401 | 502 `GATEWAY_INVALID_CREDENTIALS` |
  | Gateway responde 422 | 422 `GATEWAY_INVALID_VALUE` |
  | Gateway responde 429 | 429 `GATEWAY_RATE_LIMITED` |
  | Gateway responde 503 | 503 `GATEWAY_UNAVAILABLE` |
  | Timeout | 504 `GATEWAY_TIMEOUT` |
  | Falha de rede | 503 `GATEWAY_UNREACHABLE` |

- Normaliza os status (`cancelled` → `CANCELED`) e **recusa status desconhecido**, em vez de tratá-lo como "pendente" em silêncio.
- Protege o id na URL (`encodeURIComponent`), evitando *path traversal*.

**Por que existe o modo `mock`:** o token do Juntos Se Faz depende de cadastro na plataforma. Para a aplicação rodar para qualquer avaliador sem credenciais, o `MockGateway` devolve respostas no **mesmo formato** do sandbox real. Para usar o sandbox de verdade, basta definir `GATEWAY_MODE=juntosefaz` e `JUNTOSEFAZ_TOKEN`; nenhuma linha de código muda. O adaptador real foi validado de duas formas:
- testes automatizados com `fetch` simulado;
- uma chamada real ao sandbox com token inválido, que devolveu `401 {"error":"invalid_token"}`, como documentado.

### Fluxo de um pagamento

```
Cliente        Front-end           API                          Gateway
  │  Comprar      │                  │                              │
  │─────────────> │ POST /payments   │                              │
  │               │────────────────> │ preço vem do BANCO           │
  │               │                  │ cria Order (PENDING)         │
  │               │                  │ POST /payments ────────────> │
  │               │                  │ <──── id, status, pix_code ──│
  │               │                  │ salva Payment + evento       │
  │               │ <── pixCode ──── │ (transação no banco)         │
  │  QR Code      │                  │                              │
  │               │ GET a cada 4s ─> │ pendente? consulta (polling) │
  │               │                  │ <── webhook (HMAC) ───────── │
  │               │ <── APPROVED ─── │ atualiza Payment e Order     │
```

### Regras de status

O status é uma **máquina de estados** ([`payment-status.ts`](backend/src/services/payment-status.ts)):

```
PENDING ──> APPROVED ──> REFUNDED
   ├──────> DECLINED
   ├──────> FAILED
   ├──────> EXPIRED    (Pix não pago no prazo)
   └──────> CANCELED   (cliente cancelou)
```

- **Um único ponto** muda o status (`PaymentService.updateStatus`). Polling, webhook, simulação e expiração passam por ele.
- Ele roda numa **transação** com `SELECT ... FOR UPDATE`, então um webhook e um polling simultâneos não se atropelam.
- É **idempotente**: o mesmo evento repetido não muda nada nem duplica registros.
- **Nunca regride**: um evento atrasado `pending` depois de `approved` é ignorado e registrado no log.
- Cada mudança gera um `PaymentEvent` (de → para, origem e data), que forma a linha do tempo e serve de auditoria. A resposta bruta do gateway fica em `rawResponse`, que não é exposto ao cliente.

### Webhook

A documentação do Juntos Se Faz **não define** formato, eventos nem assinatura de webhook. Por isso o contrato foi definido pela aplicação e documentado no Swagger:

- `POST /api/webhooks/payment` com o corpo `{ "gatewayId": "...", "status": "approved" }`.
- Header `X-Signature`: **HMAC-SHA256** (hex) do corpo **cru**, com a chave `WEBHOOK_SECRET`. A rota recebe o corpo como bytes, antes do `express.json()`, porque reserializar o JSON mudaria a assinatura. A comparação usa `timingSafeEqual`.

Exemplo para testar manualmente:
```bash
BODY='{"gatewayId":"<gatewayId do pagamento>","status":"approved"}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" -hex | awk '{print $NF}')
curl -X POST http://localhost:3333/api/webhooks/payment \
  -H 'Content-Type: application/json' -H "X-Signature: $SIG" -d "$BODY"
```

## Arquitetura

```
loja-digital-pagamentos/
├── docker-compose.yml        # db, migrate, api, web
├── .env.example              # variáveis do Compose
├── backend/
│   ├── prisma/               # schema.prisma (contrato) e seed
│   ├── migrations/           # migrações versionadas (Prisma 8)
│   ├── src/
│   │   ├── config/           # env.ts: validação das variáveis de ambiente
│   │   ├── routes/           # URLs, middlewares e controller de cada rota
│   │   ├── controllers/      # lê req, chama o service, escreve res
│   │   ├── services/         # regras de negócio (pagamento, status, webhook, auth)
│   │   ├── gateways/         # adaptadores de gateway (interface, Juntos Se Faz, mock)
│   │   ├── middlewares/      # autenticação, validação, rate limit, erros
│   │   ├── schemas/          # schemas do Zod (validação de entrada)
│   │   ├── lib/              # erros, dinheiro, senha, JWT
│   │   ├── docs/             # especificação OpenAPI (Swagger)
│   │   ├── app.ts            # monta o Express (sem listen, para os testes)
│   │   └── server.ts         # sobe o servidor e faz o encerramento gracioso
│   └── tests/                # unit/ e integration/
└── frontend/
    ├── nginx.conf            # SPA, proxy /api e cabeçalhos de segurança
    └── src/
        ├── pages/            # Vitrine, Login/Cadastro, Checkout, Pagamento, Pedidos
        ├── components/       # UI reutilizável, Layout, StatusBadge, RequireAuth
        ├── context/          # providers de autenticação e notificações
        ├── hooks/            # usePayment (polling), useAuth, useToast
        └── lib/              # cliente HTTP, formatação, validação
```

**Responsabilidade de cada camada:**
- **Route:** liga a URL aos middlewares e ao controller.
- **Controller:** só faz HTTP.
- **Service:** concentra a regra de negócio e não conhece `req`/`res`, então pode ser testado sem HTTP.
- **Gateway:** só conversa com a API externa.

**Modelo de dados:**

```
User 1──N Order N──1 Product
            │
            1──N Payment 1──N PaymentEvent
```

## API

A documentação interativa completa está em **`/docs`** (Swagger UI). A especificação em JSON fica em `/docs.json`. Todas as respostas de erro seguem o formato `{ "error": "CODIGO", "message": "..." }`; erros de validação incluem `issues: [{ path, message }]`.

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/health` | | Health check |
| POST | `/api/auth/register` | | Cadastro (devolve o token) |
| POST | `/api/auth/login` | | Login |
| GET | `/api/auth/me` | ✓ | Usuário atual |
| GET | `/api/products` | | Produtos ativos |
| GET | `/api/products/:id` | | Detalhe do produto |
| POST | `/api/payments` | ✓ | Cria o pedido e a cobrança Pix |
| GET | `/api/payments` | ✓ | Histórico de transações |
| GET | `/api/payments/:id` | ✓ | Consulta o pagamento (com linha do tempo) |
| POST | `/api/payments/:id/cancel` | ✓ | Cancela um Pix pendente |
| POST | `/api/payments/:id/simulate` | ✓ | Sandbox: simula a aprovação ou a recusa |
| POST | `/api/webhooks/payment` | HMAC | Notificação de status do gateway |
| GET, POST | `/api/admin/products` | ADMIN | Lista ou cria produtos |
| PATCH, DELETE | `/api/admin/products/:id` | ADMIN | Edita ou desativa um produto |

## Segurança

- **Credenciais:**
  - o token do gateway e os segredos vivem só em variáveis de ambiente, validadas na inicialização;
  - os arquivos `.env` estão no `.gitignore`, e só os `.env.example` (sem valores) são versionados;
  - o token nunca é logado nem devolvido ao cliente.
- **Valor sempre do servidor:** o preço vem do banco. Um `amount` enviado pelo cliente é ignorado, o que é coberto por teste.
- **IDOR:** um usuário que tenta acessar o pagamento de outro recebe **404**, para não revelar que o id existe.
- **Senhas:**
  - hash com `scrypt` e salt aleatório, comparado com `timingSafeEqual`;
  - o login responde a **mesma mensagem e no mesmo tempo** para e-mail inexistente ou senha errada, o que impede descobrir quais e-mails têm conta.
- **JWT:**
  - algoritmo fixado em HS256, o que bloqueia o ataque `alg: none`;
  - expiração configurável;
  - papel (`role`) no token para as rotas de admin.
- **Validação:**
  - toda entrada passa por Zod (corpo e parâmetros de rota);
  - limite de tamanho do corpo (10 kB);
  - JSON malformado responde 400, não 500.
- **Webhook:** assinatura HMAC-SHA256 sobre o corpo cru, idempotência e bloqueio de regressão de status.
- **Rate limit:**
  - login e cadastro: 20 tentativas a cada 15 minutos;
  - criação de pagamento: 20 por minuto;
  - limite geral da API.
- **Cabeçalhos HTTP:**
  - `helmet` na API;
  - CSP, `X-Frame-Options` e `nosniff` no nginx;
  - CORS restrito às origens configuradas.
- **Erros:** erros inesperados devolvem uma mensagem genérica; os detalhes ficam só no log do servidor.
- **Docker:** a API roda como usuário não-root, a imagem final contém só as dependências de produção, e as dependências sobem em ordem, guiadas por healthchecks.
- **Nenhum segredo versionado:** as senhas e chaves dos testes são geradas a cada execução, e o Compose recebe os segredos só pelo `.env`.

## Testes

São **82 testes automatizados**, todos passando: 63 no back-end e 19 no front-end.

**Back-end (63)**
- **37 unitários**, sem banco: conversão de dinheiro, montagem da URL do banco, máquina de status, hash de senha, JWT (chave forjada, expirado, `alg: none`), assinatura do webhook e o adaptador do Juntos Se Faz com `fetch` simulado (URL, header Bearer, conversão para reais, tradução de cada erro HTTP, timeout, *path traversal*, token fora das mensagens de erro).
- **26 de integração**, com Supertest e PostgreSQL:
  - cadastro e login;
  - produtos e permissões de admin;
  - compra que ignora o valor enviado pelo cliente;
  - aprovação, recusa, cancelamento e expiração;
  - IDOR;
  - histórico;
  - gateway fora do ar na criação e na consulta;
  - webhook: assinatura, idempotência e bloqueio de regressão.

Os testes de integração usam um banco **separado** (`loja_test`), para nunca alterar os dados de desenvolvimento.

```bash
docker compose up -d db          # Postgres no ar
cd backend
npm run db:migrate:test          # cria o banco loja_test e aplica as migrações
npm test                         # todos os testes
npm run test:unit                # só unitários (não precisam de banco)
npm run test:integration         # só integração
```

**Front-end (19)**, com Vitest, sem navegador:
- **Cliente HTTP:**
  - o token só vai nas rotas autenticadas;
  - o checkout envia apenas `productId` (o preço é do servidor);
  - erros da API viram `ApiError` com os campos;
  - falha de rede e resposta não JSON mostram mensagem amigável;
  - logout automático quando a sessão expira (mas não num login errado);
  - o id é codificado na URL;
  - funciona sem `localStorage`.
- **Validação** dos formulários: cadastro, confirmação de senha e login.
- **Formatação:** valores em reais e contagem regressiva.
- **Polling:** resultado do `fetchPayment` para "não encontrado", erro temporário e requisição cancelada.

```bash
cd frontend
npm test
```

### Integração contínua

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda a cada push e pull request, em três jobs:

| Job | O que roda |
|---|---|
| Back-end | Checagem de tipos, testes unitários, migração do banco de testes, testes de integração (com um PostgreSQL de serviço) e build |
| Front-end | Lint, testes e build |
| Docker | Build das imagens da API e do front-end |

O banco do CI usa autenticação `trust` (descartável) e os segredos são gerados a cada execução, então o workflow não contém nenhuma credencial.

## Decisões técnicas e limitações

- **Dinheiro em centavos (inteiro).** A conversão para reais acontece só no adaptador do gateway.
- **O banco é a fonte da verdade do status.** O `GET /payments/:id` do sandbox sempre responde `pending`, porque o simulador não guarda dados. Por isso o status é mantido localmente e só muda por eventos (webhook, simulação, cancelamento ou expiração). Se o gateway estiver fora do ar na consulta, a API devolve o status salvo em vez de falhar.
- **A chamada ao gateway fica fora da transação do banco**, para não segurar uma conexão esperando a rede. Se a cobrança for criada no gateway e o banco falhar em seguida, o caso é registrado no log para conciliação. Numa versão de produção, isso seria resolvido com uma fila ou o padrão *outbox*.
- **Exclusão lógica de produtos.** Pedidos antigos apontam para o produto (chave estrangeira), então "excluir" significa desativar.
- **Prisma 8 RC.** Foi escolhido ciente de que ainda não é estável. O planejador de migrações gerou SQL inválido numa troca de enums (apagava os tipos antigos antes de converter as colunas e tentava converter um enum diretamente em outro). A migração [`domain_model`](backend/migrations/app/20261129T1255_domain_model/migration.ts) foi corrigida à mão, com comentários explicando o motivo.
- **Build com esbuild.** O `tsc` faz a checagem de tipos e o esbuild gera o bundle. Isso resolve a resolução de módulos ESM no Node sem precisar escrever as extensões `.js` nos imports.
- **Não implementado (fora do escopo do prazo):**
  - deploy público;
  - integração com a Pagsmile (a interface `PaymentGateway` já permite adicioná-la sem alterar os services);
  - tela de administração no front (as rotas de admin existem e podem ser usadas pelo Swagger);
  - estorno (`REFUNDED` já está previsto na máquina de estados).

## Uso de inteligência artificial

O uso de IA é declarado aqui, como o desafio pede.

**Ferramenta:** Claude (Anthropic), via **Claude Code** integrado ao VS Code.

**Etapas em que foi usada e finalidade:**

1. **Planejamento e tutoria (início do projeto).** A IA funcionou como guia passo a passo, para encontrar o caminho mais rápido para entregar o que o desafio propõe:
   - leitura e resumo da documentação do Juntos Se Faz;
   - sugestão de stack e de arquitetura em camadas;
   - roteiro de etapas (ambiente, banco, API, gateway, webhook, front, Docker, testes);
   - explicação de conceitos como idempotência, HMAC, IDOR e dinheiro em centavos.

   Nessa fase, eu escrevi o código seguindo o roteiro: a estrutura de pastas, o schema do banco, o seed, as primeiras versões dos módulos de auth, produtos e pagamentos, o adaptador do gateway, o webhook e a máquina de status. A IA revisava e explicava os erros (por exemplo, erros de tipagem do TypeScript no Express 5).

2. **Desenvolvimento na reta final.** Por causa do prazo de 3 dias úteis e de um problema de saúde que me fez perder um dia, passei a usar a IA também para **gerar e refatorar código**, a partir do que eu já tinha construído:
   - **Back-end:** correção de bugs que eu tinha deixado, entre eles:
     - validação do `env` que quebraria na inicialização;
     - token expirado respondendo 500 em vez de 401;
     - cadastro sem hash de senha;
     - build que não rodava no Node.

     Também gerou a migração `domain_model`, a autenticação com papéis, o cancelamento, a simulação e a expiração de pagamentos, o rate limit e o tratamento de erros.
   - **Documentação da API** (Swagger/OpenAPI).
   - **Testes automatizados** (unitários e de integração) e o **CI** no GitHub Actions.
   - **Front-end** completo (React).
   - **Docker** (Dockerfiles, nginx e Compose) e este README.

**Como o código foi revisado, validado e testado:**
- **Revisão por etapas:** cada etapa terminava num ponto de parada. Eu revisava as mudanças antes de fazer o commit, e cada commit do histórico foi feito por mim, nesses pontos de revisão.
- **Testes automatizados:** 82 testes (63 no back-end, contra um PostgreSQL real, e 19 no front-end), rodando também no CI a cada push.
- **Testes manuais da API** com `curl`, cobrindo login, validação, acesso a pagamento de outro usuário e webhook com assinatura errada, repetido e fora de ordem.
- **Gateway real:** uma chamada ao sandbox do Juntos Se Faz confirmou o formato de autenticação e de erro.
- **Instalação do zero:** `docker compose up --build` testado com banco vazio, mais o fluxo completo de compra através do nginx.
- **Alerta de segurança:** o GitGuardian apontou uma senha fictícia escrita num teste. Analisei o alerta (não era uma credencial real) e corrigi: os testes passaram a gerar seus valores sensíveis em tempo de execução.

Conheço as decisões técnicas, a arquitetura e as regras de negócio descritas aqui e estou preparado para explicá-las numa entrevista técnica.
