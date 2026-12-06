# cofrinho-finance

Controle de finanças pessoais em **BRL e EUR**: lançamentos rápidos por um **bot do Telegram**
e análises num **dashboard web**.

![Dashboard com dados fictícios](docs/img/dashboard.png)

- **Bot:** `/gasto 25,90 Mercado feira` → `✅ Gasto de R$ 25,90 em Mercado registrado`
- **Dashboard:** saldo e entradas/saídas do mês, gastos por categoria, saldo diário,
  entradas × saídas por mês, tabela filtrável e exibição em BRL, EUR ou USD.

## Sumário

- [Arquitetura](#arquitetura)
- [Configuração (.env)](#configuração-env)
- [Rodando localmente](#rodando-localmente)
- [Bot do Telegram](#bot-do-telegram)
- [Deploy numa VPS](#deploy-numa-vps)
- [Operação: atualizar, backup, logs](#operação)
- [Problemas comuns](#problemas-comuns)
- [Segurança](#segurança)
- [Documentação adicional](#documentação-adicional)

## Arquitetura

```
                   ┌──────────── VPS ──────────────────────────────────────────┐
 navegador ──HTTPS─┤ Traefik v3 ──/api/*──▶ backend (Spring Boot) ──▶ Postgres 17 │
 Telegram ───HTTPS─┤   (Let's Encrypt) ─/*─▶ frontend (nginx + React)            │
                   └───────────────────────────────────────────────────────────┘
```

| Parte | Tecnologia |
|---|---|
| Backend | Java 21, Spring Boot 4.2 (Web, Data JPA/Hibernate, Security com JWT stateless) |
| Banco | PostgreSQL 17 — schema versionado com **Flyway** ([`db/migration`](backend/src/main/resources/db/migration)), Hibernate em `ddl-auto=validate`, valores em `NUMERIC(15,2)`/`BigDecimal` |
| Frontend | React 19 + TypeScript + Vite, Tailwind CSS 4, Recharts, TanStack Query |
| Infra | Docker (builds multi-stage), docker-compose, Traefik v3 com HTTPS |

> A especificação original pedia Spring Boot 3; usamos a 4.2 porque a linha 3.x não recebe mais
> correções gratuitas desde jun/2026.

```
backend/      API REST + webhook do Telegram
  src/main/resources/db/migration/   migrações Flyway (V1, V2, ...)
frontend/     dashboard (SPA servida por nginx)
docs/         API, modelo de dados, imagens
docker-compose.yml        postgres + backend + frontend
docker-compose.prod.yml   overlay de produção: Traefik + HTTPS
.env.example              todas as variáveis, comentadas
```

## Configuração (.env)

Toda configuração vem de variáveis de ambiente; nenhum segredo fica no código.

```bash
cp .env.example .env
```

| Variável | Obrigatória | Descrição |
|---|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | sim | banco (`openssl rand -hex 24` para a senha) |
| `JWT_SECRET` | sim | ≥ 32 bytes (`openssl rand -base64 48`); sem ele o backend não sobe |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | sim | seu usuário do dashboard, criado no 1º boot. Mudar a senha aqui e reiniciar troca a senha |
| `TZ` | — | fuso de "hoje"/"mês corrente" (padrão `America/Sao_Paulo`) |
| `JWT_EXPIRATION_MINUTES` | — | validade do login (padrão 720 = 12 h) |
| `TELEGRAM_BOT_TOKEN` | p/ bot | token do @BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | p/ bot | `openssl rand -hex 32` (só `A-Z a-z 0-9 _ -`) |
| `TELEGRAM_CHAT_ID` | p/ bot | o único chat que o bot atende |
| `DOMAIN`, `ACME_EMAIL` | produção | domínio do app e e-mail do Let's Encrypt |
| `CORS_ALLOWED_ORIGINS`, `TELEGRAM_WEBHOOK_URL` | — | em produção são derivadas do `DOMAIN` |
| `POSTGRES_PORT`, `FRONTEND_PORT` | — | portas locais (só em `127.0.0.1`) |

## Rodando localmente

Pré-requisito: Docker. Para desenvolver também: JDK 21+ e Node 22+ (Maven não precisa — use `./mvnw`).

### Opção A — tudo em Docker

```bash
cp .env.example .env    # preencha POSTGRES_PASSWORD, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up -d --build
```

Abra **http://localhost:8081** e entre com `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
O nginx do frontend repassa `/api` ao backend. Para parar: `docker compose down`
(os dados ficam no volume; `down -v` apaga tudo).

### Opção B — desenvolvimento (hot reload)

```bash
docker compose up -d postgres                   # só o banco

cd backend && ./mvnw spring-boot:run            # API em :8080 (lê o ../.env sozinho)
cd frontend && npm install && npm run dev       # http://localhost:5173 (proxy /api → :8080)
```

> Se já existir um PostgreSQL instalado na máquina usando a porta 5432, defina
> `POSTGRES_PORT=5433` no `.env`.

### Primeiros dados

O banco já vem com categorias padrão (Mercado, Restaurante, Salário…). Crie uma conta pelo bot
(`/add-conta Nubank BRL`) ou pela API:

```bash
TOKEN=$(curl -s localhost:8081/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"voce@exemplo.com","senha":"sua-senha"}' | jq -r .token)

curl localhost:8081/api/accounts -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"nome":"Nubank","moeda":"BRL","saldoInicial":1500}'
```

### Testes

```bash
cd backend && ./mvnw test     # 90 testes; precisa do Docker rodando (Postgres real via Testcontainers)
cd frontend && npm test       # 12 testes (Vitest)
```

Cobrem os parsers de comando do Telegram, os serviços de análise, autenticação, isolamento entre
usuários e a API ponta a ponta.

## Bot do Telegram

1. No [@BotFather](https://t.me/BotFather): `/newbot` → copie o token para `TELEGRAM_BOT_TOKEN`.
2. `TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 32)`.
3. **Descubra seu `chat_id`:** com o app no ar, mande qualquer mensagem ao bot e veja o log
   (`docker compose logs backend | grep chat_id`): `chat não autorizado: chat_id=123456789`.
   Coloque em `TELEGRAM_CHAT_ID` e recrie o backend (`docker compose up -d backend`).

O Telegram só entrega mensagens a uma URL **HTTPS pública**. Em produção o backend registra o
webhook e o menu de comandos sozinho ao subir. Para testar localmente, use um túnel
(ex.: `ngrok http 8081`) e defina `TELEGRAM_WEBHOOK_URL=https://<seu-túnel>/api/integration/telegram-webhook`.

| Comando | Exemplo |
|---|---|
| `/gasto <valor> <categoria> [descrição]` | `/gasto 25,90 Mercado feira da semana` |
| `/entrada <valor> <categoria> [descrição]` | `/entrada 1.500 Salário` |
| `@conta` (em qualquer posição) | `/gasto 12 Transporte @Wise` |
| `/categorias` | lista despesas e receitas |
| `/add-categoria <nome> <despesa\|receita>` | `/add-categoria Pet Shop despesa` |
| `/contas` | contas com saldo atual |
| `/add-conta <nome> <BRL\|EUR>` | `/add-conta Nubank BRL` |
| `/help` | ajuda |

- Valores no formato brasileiro: `25,90`, `1.234,56`, `1234` (`25.90` também vale).
- Sem `@conta`, usa a **conta mais antiga**. Nomes com espaço: `@Conta_Conjunta`.
- Categorias ignoram maiúsculas e acentos (`saude` = `Saúde`) e podem ter até 3 palavras.
- O Telegram não aceita hífen no menu, por isso `/add_conta` e `/add_categoria` também funcionam.

## Deploy numa VPS

Pensado para Ubuntu 24.04, mas qualquer Linux com Docker serve. Mínimo 1 vCPU / 1 GB RAM (2 GB recomendado).

**1. DNS** — crie um registro `A` (e `AAAA`, se tiver IPv6) de `financas.seudominio.com` para o IP
da VPS. Espere propagar (`dig +short financas.seudominio.com`).

**2. Docker e firewall**

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker

sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw enable
```

> As portas 80 e 443 precisam estar livres (nada de nginx/apache do sistema) e abertas também
> no firewall do provedor.

**3. Código e configuração**

```bash
git clone <url-do-repositório> cofrinho-finance && cd cofrinho-finance
cp .env.example .env && chmod 600 .env
nano .env
```

Preencha no mínimo: `POSTGRES_PASSWORD`, `JWT_SECRET`, `ADMIN_*`, `DOMAIN`, `ACME_EMAIL` e, para o
bot, `TELEGRAM_BOT_TOKEN` e `TELEGRAM_WEBHOOK_SECRET`. Descomente também:

```bash
COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml
```

(assim todo `docker compose ...` já inclui o Traefik; sem isso, passe `-f docker-compose.yml -f docker-compose.prod.yml`).

**4. Subir**

```bash
docker compose up -d --build
docker compose ps          # tudo "healthy" em ~1 min
```

O Traefik pede o certificado ao Let's Encrypt no primeiro acesso. Abra `https://DOMAIN`.

**5. Conferir**

```bash
curl -I https://DOMAIN                              # 200, com Strict-Transport-Security
curl -s -o /dev/null -w '%{http_code}\n' https://DOMAIN/api/accounts   # 401 (precisa de login)
docker compose logs backend | grep -i telegram       # "Webhook do Telegram registrado em ..."
```

Depois faça o passo 3 do [bot](#bot-do-telegram) para cadastrar seu `chat_id`.

Em produção ficam expostas **só as portas 80 e 443**: HTTP redireciona para HTTPS, o Postgres não é
publicado e `/actuator` não é roteado.

## Operação

**Atualizar**

```bash
git pull && docker compose up -d --build
```

**Backup e restauração**

```bash
# backup (agende no cron, ex.: diário)
docker compose exec -T postgres sh -c 'pg_dump --clean --if-exists -U "$POSTGRES_USER" "$POSTGRES_DB"' \
  | gzip > backup-$(date +%F).sql.gz

# restauração (o --clean do backup apaga e recria as tabelas)
gunzip -c backup-AAAA-MM-DD.sql.gz | docker compose exec -T postgres \
  sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Guarde os backups fora da VPS.

**Logs**

```bash
docker compose logs -f backend      # API e bot
docker compose logs -f traefik      # acessos e certificados
```

**Mudanças no schema** — ficam em migrações Flyway (`backend/src/main/resources/db/migration`), que o
backend aplica sozinho ao subir: banco novo recebe todas, banco existente só as que faltam. Nunca
edite uma migração já aplicada; crie a próxima (`V3__descricao.sql`). Bancos criados antes do Flyway
(pelo antigo `creation.sql`) são reconhecidos automaticamente como versão 1. Antes de atualizar em
produção, faça o backup acima.

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| Backend não sobe: `JWT_SECRET ausente ou curto demais` | defina `JWT_SECRET` com ≥ 32 bytes |
| Login responde 401 com a senha certa | `ADMIN_PASSWORD` vazio no 1º boot (o usuário não foi criado): preencha e reinicie o backend |
| Login responde 429 | 5 senhas erradas em 15 min: espere ou reinicie o backend |
| "Todas as contas" não aparece no seletor | há contas em BRL e EUR — somar moedas diferentes não faz sentido; escolha uma conta |
| Certificado inválido/"TRAEFIK DEFAULT CERT" | DNS ainda não aponta para a VPS, ou 80/443 bloqueadas. Veja `docker compose logs traefik \| grep -i acme` |
| Bot não responde | confira `getWebhookInfo` (abaixo), o `TELEGRAM_CHAT_ID` e `docker compose logs backend` |
| Porta 5432 em uso ao rodar localmente | já existe um Postgres na máquina: `POSTGRES_PORT=5433` |

```bash
# estado do webhook no Telegram (não cole o token em lugar público)
curl -s "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/getWebhookInfo"
```

## Segurança

- Senhas com **BCrypt**; JWT **HS256** stateless, com expiração e emissor validados.
- Login com proteção contra força bruta (5 falhas/15 min) e mesma resposta para e-mail
  inexistente e senha errada.
- Cada usuário só enxerga as próprias contas e transações (o resto responde 404).
- **CORS** restrito ao domínio do frontend.
- Webhook do Telegram exige o header secreto (comparação em tempo constante) e só atende o
  `chat_id` cadastrado; updates repetidos não duplicam lançamentos.
- Traefik com HSTS, CSP rígida, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`.
- Containers sem root; Postgres numa rede separada, só acessível pelo backend.
- Nenhum segredo no repositório: tudo no `.env` (ignorado pelo git).

## Documentação adicional

- [docs/api.md](docs/api.md) — referência completa da API REST
- [docs/modelo-de-dados.md](docs/modelo-de-dados.md) — tabelas e regras do banco
