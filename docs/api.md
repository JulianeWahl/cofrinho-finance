# API REST

Base: `/api`. Corpo e respostas em JSON. Datas `AAAA-MM-DD`, meses `AAAA-MM`.
Valores monetários são números com 2 casas, na moeda da conta.

Erros seguem a RFC 9457 (`application/problem+json`):

```json
{ "status": 422, "title": "Unprocessable Content", "detail": "A categoria \"Mercado\" é de DESPESA, mas a transação é RECEITA." }
```

| Status | Quando |
|---|---|
| 400 | corpo/parâmetro inválido (`errors` traz a mensagem de cada campo) |
| 401 | sem token, token inválido/expirado, ou e-mail/senha errados |
| 404 | recurso inexistente **ou de outro usuário** |
| 409 | nome duplicado |
| 422 | regra de negócio (tipo × categoria, período inválido, moedas misturadas) |
| 429 | login bloqueado após 5 falhas em 15 min (`Retry-After`) |

## Autenticação

Todas as rotas exigem `Authorization: Bearer <token>`, exceto `POST /api/auth/login`,
`POST /api/integration/telegram-webhook` e `/actuator/health` (este último não é exposto pelo Traefik).

| Método | Rota | Corpo / resposta |
|---|---|---|
| POST | `/api/auth/login` | `{email, senha}` → `{token, tokenType, expiresAt, owner: {id, nome, email}}` |
| GET | `/api/auth/me` | `{id, nome, email}` |

## Contas e categorias

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/accounts` | lista com `saldoAtual` (= saldo inicial + receitas − despesas) |
| GET | `/api/accounts/{id}` | uma conta |
| POST | `/api/accounts` | `{nome, moeda: "BRL"\|"EUR", saldoInicial?}` → 201 |
| GET | `/api/categories?tipo=` | categorias; `tipo` opcional (`DESPESA`/`RECEITA`) |

## Transações

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/transactions` | filtros `accountId`, `categoryId`, `tipo`, `from`, `to`; paginação `page` (0…), `size` (padrão 50, máx. 500), `sort` (padrão `data,desc`) |
| GET | `/api/transactions/{id}` | uma transação |
| POST | `/api/transactions` | ver corpo abaixo → 201 |
| PUT | `/api/transactions/{id}` | mesmo corpo do POST |
| DELETE | `/api/transactions/{id}` | 204 |

```json
{
  "accountId": 1,
  "categoryId": 1,
  "valor": 25.90,
  "tipo": "DESPESA",
  "descricao": "feira",
  "data": "2026-12-05"
}
```

- `valor` > 0, até 2 casas decimais.
- `tipo` é opcional: se omitido, vem da categoria; se informado, precisa bater com ela.
- `data` é opcional: padrão = hoje no fuso `TZ`.

Resposta paginada:

```json
{ "content": [ { "id": 7, "accountId": 1, "accountNome": "Nubank", "moeda": "BRL",
                 "categoryId": 1, "categoryNome": "Mercado", "tipo": "DESPESA",
                 "valor": 25.90, "descricao": "feira", "data": "2026-12-05",
                 "criadoEm": "2026-12-05T15:30:00Z" } ],
  "page": 0, "size": 50, "totalElements": 1, "totalPages": 1 }
```

## Analytics

Todos aceitam `accountId` opcional. Sem ele, considera todas as contas — **só se estiverem na
mesma moeda** (senão 422). Toda resposta traz `moeda`. "Hoje" e "mês corrente" usam o fuso `TZ`.

| Rota | Parâmetros (padrão) | Resposta |
|---|---|---|
| `GET /api/analytics/summary` | `from`, `to` (mês corrente) | `saldoAnterior`, `totalEntradas`, `totalSaidas`, `resultado`, `saldo` (fim do período) |
| `GET /api/analytics/by-category` | `from`, `to` (mês corrente), `tipo` (`DESPESA`) | `total`, `categorias[]: {categoryId, nome, total, percentual}` do maior para o menor |
| `GET /api/analytics/daily-balance` | `from`, `to` (últimos 30 dias; máx. 731 dias) | `dias[]: {data, entradas, saidas, saldo}` — um ponto por dia, inclusive sem movimento |
| `GET /api/analytics/monthly` | `from`, `to` em `AAAA-MM` (últimos 12 meses; máx. 120) | `meses[]: {mes, entradas, saidas, resultado}` — inclusive meses vazios |

## Webhook do Telegram

`POST /api/integration/telegram-webhook` — chamado pelo Telegram, não pelo frontend.
Exige o header `X-Telegram-Bot-Api-Secret-Token` igual a `TELEGRAM_WEBHOOK_SECRET` (senão 401)
e só processa mensagens do `telegram_chat_id` do usuário. A resposta já é a mensagem de volta
(`{"method": "sendMessage", "chat_id": ..., "text": ...}`).
