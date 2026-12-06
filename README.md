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

README completo (execução local e deploy) na etapa 8.
