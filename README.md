# money-flow

Controle de finanças pessoais (BRL/EUR) com bot do Telegram e dashboard web.

```
backend/    Spring Boot 3 (Java 21) — API REST + webhook do Telegram
  db/creation.sql   schema do PostgreSQL
frontend/   React + TypeScript + Vite + Tailwind + Recharts
docs/       documentação
```

## Subindo o banco (etapa 1)

```bash
cp .env.example .env      # preencha POSTGRES_PASSWORD
docker compose up -d postgres
docker compose exec postgres psql -U moneyflow -d moneyflow -c '\dt'
```

> O `creation.sql` só roda quando o volume está vazio. Para recriar o banco:
> `docker compose down -v && docker compose up -d postgres`.

## Backend

Requer JDK 21+. Não precisa instalar Maven (use o wrapper `mvnw`).
O `.env` da raiz é lido automaticamente. Antes de subir, preencha:

- `JWT_SECRET` — obrigatório, mínimo 32 bytes (`openssl rand -base64 48`). Sem ele o backend não sobe.
- `ADMIN_EMAIL` e `ADMIN_PASSWORD` — o usuário inicial é criado no primeiro boot.
  Mudar `ADMIN_PASSWORD` e reiniciar troca a senha.

```bash
cd backend
./mvnw spring-boot:run     # API em http://localhost:8080
./mvnw test                # testes (precisa do Docker rodando: usa Testcontainers)
```

### Autenticação

```bash
curl -X POST localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email": "voce@exemplo.com", "senha": "sua-senha"}'
# -> {"token": "eyJ...", "tokenType": "Bearer", "expiresAt": "...", "owner": {...}}

curl localhost:8080/api/accounts -H "Authorization: Bearer eyJ..."
```

Todas as rotas exigem o token, exceto `POST /api/auth/login`, o webhook do Telegram e
`/actuator/health`. Após 5 senhas erradas para o mesmo e-mail, o login fica bloqueado
por 15 minutos (HTTP 429).

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/auth/login` | `{email, senha}` → JWT |
| GET | `/api/auth/me` | usuário do token |
| GET | `/api/accounts` | contas com `saldoAtual` |
| GET | `/api/accounts/{id}` | uma conta |
| POST | `/api/accounts` | `{nome, moeda: BRL\|EUR, saldoInicial?}` |
| GET | `/api/categories?tipo=` | categorias (filtro opcional DESPESA/RECEITA) |
| GET | `/api/transactions` | filtros `accountId`, `categoryId`, `tipo`, `from`, `to` (AAAA-MM-DD); paginação `page`, `size`, `sort` |
| GET | `/api/transactions/{id}` | uma transação |
| POST | `/api/transactions` | `{accountId, categoryId, valor, tipo?, descricao?, data?}` |
| PUT | `/api/transactions/{id}` | mesmo corpo do POST |
| DELETE | `/api/transactions/{id}` | remove |

### Analytics

Todos aceitam `accountId` opcional. Sem ele, soma todas as contas — desde que estejam na
mesma moeda (senão, HTTP 422 pedindo uma conta). Toda resposta traz o campo `moeda`.

| Rota | Parâmetros (padrão) | Retorna |
|---|---|---|
| `GET /api/analytics/summary` | `from`, `to` (mês corrente) | `saldoAnterior`, `totalEntradas`, `totalSaidas`, `resultado`, `saldo` (no fim do período) |
| `GET /api/analytics/by-category` | `from`, `to` (mês corrente), `tipo` (DESPESA) | `total` e `categorias[]` com `total` e `percentual`, do maior para o menor |
| `GET /api/analytics/daily-balance` | `from`, `to` (últimos 30 dias; máx. 731) | `dias[]` com `entradas`, `saidas` e `saldo` no fim de cada dia, inclusive dias sem movimento |
| `GET /api/analytics/monthly` | `from`, `to` em `AAAA-MM` (últimos 12 meses; máx. 120) | `meses[]` com `entradas`, `saidas` e `resultado`, inclusive meses vazios |

"Hoje" e "mês corrente" são calculados no fuso `TZ` (padrão `America/Sao_Paulo`).

Erros seguem o padrão RFC 9457 (`application/problem+json`).

## Bot do Telegram

1. Crie o bot com o [@BotFather](https://t.me/BotFather) (`/newbot`) e copie o token para `TELEGRAM_BOT_TOKEN`.
2. Gere o segredo do webhook: `openssl rand -hex 32` → `TELEGRAM_WEBHOOK_SECRET`.
3. Descubra seu `chat_id`: mande qualquer mensagem ao bot e procure no log do backend
   `chat não autorizado: chat_id=...`. Coloque em `TELEGRAM_CHAT_ID` e reinicie.
4. Com `TELEGRAM_WEBHOOK_URL` preenchida (URL pública HTTPS), o backend registra o webhook e o
   menu de comandos sozinho ao subir.

O webhook (`POST /api/integration/telegram-webhook`) só aceita chamadas com o header
`X-Telegram-Bot-Api-Secret-Token` correto e só responde ao `chat_id` cadastrado.

| Comando | Exemplo |
|---|---|
| `/gasto <valor> <categoria> [descrição]` | `/gasto 25,90 Mercado feira da semana` |
| `/entrada <valor> <categoria> [descrição]` | `/entrada 1.500 Salário` |
| `@conta` em qualquer posição | `/gasto 12 Transporte @Wise` (sem `@`, usa a conta mais antiga) |
| `/categorias` | |
| `/add-categoria <nome> <despesa\|receita>` | `/add-categoria Pet Shop despesa` |
| `/contas` | lista com saldo atual |
| `/add-conta <nome> <BRL\|EUR>` | `/add-conta Nubank BRL` |
| `/help` | |

- Valores no formato brasileiro: `25,90`, `1.234,56`, `1234`. `25.90` também funciona.
- Categorias ignoram maiúsculas e acentos (`saude` = `Saúde`) e podem ter até 3 palavras.
- O Telegram não aceita hífen no menu de comandos, então `/add_conta` e `/add_categoria` também funcionam.

## Frontend

Requer Node 20+. Com o backend rodando em `localhost:8080`:

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173 (o Vite repassa /api para o backend)
npm test         # testes unitários (Vitest)
npm run build    # build de produção em dist/
```

- Seletor de conta no topo ("Todas as contas" só aparece se todas forem da mesma moeda).
- Seletor de moeda de exibição BRL/EUR/USD: a conversão usa a cotação de referência do
  BCE via [Frankfurter](https://frankfurter.dev) e é só visual — os dados continuam na moeda de cada conta.
- Tema claro/escuro segue o sistema operacional.

README completo (execução local e deploy) na etapa 8.
