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

## Backend (etapa 2)

Requer JDK 21+. Não precisa instalar Maven (use o wrapper `mvnw`).
O `.env` da raiz é lido automaticamente; preencha `ADMIN_EMAIL` e `ADMIN_PASSWORD`
para o usuário inicial ser criado no primeiro boot.

```bash
cd backend
./mvnw spring-boot:run     # API em http://localhost:8080
./mvnw test                # testes (precisa do Docker rodando: usa Testcontainers)
```

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/accounts` | contas com `saldoAtual` |
| GET | `/api/accounts/{id}` | uma conta |
| POST | `/api/accounts` | `{nome, moeda: BRL\|EUR, saldoInicial?}` |
| GET | `/api/categories?tipo=` | categorias (filtro opcional DESPESA/RECEITA) |
| GET | `/api/transactions` | filtros `accountId`, `categoryId`, `tipo`, `from`, `to` (AAAA-MM-DD); paginação `page`, `size`, `sort` |
| GET | `/api/transactions/{id}` | uma transação |
| POST | `/api/transactions` | `{accountId, categoryId, valor, tipo?, descricao?, data?}` |
| PUT | `/api/transactions/{id}` | mesmo corpo do POST |
| DELETE | `/api/transactions/{id}` | remove |

Erros seguem o padrão RFC 9457 (`application/problem+json`).

README completo (execução local e deploy) na etapa 8.
