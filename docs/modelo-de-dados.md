# Modelo de dados

Schema completo em [`backend/db/creation.sql`](../backend/db/creation.sql).

```
owner 1───N account 1───N transactions N───1 category
                  │                              │
                  └──────N recurring_payment N───┘
```

| Tabela              | Observações                                                                 |
|---------------------|-----------------------------------------------------------------------------|
| `owner`             | `email` e `telegram_chat_id` únicos; senha em BCrypt (`senha_hash`).         |
| `account`           | `moeda` ∈ {BRL, EUR}; nome único por owner; `saldo_inicial` NUMERIC(15,2).   |
| `category`          | Global; `tipo` ∈ {DESPESA, RECEITA}; nome único por tipo (case-insensitive). |
| `recurring_payment` | `dia_do_mes` entre 1 e 31; `ativo` liga/desliga a recorrência.              |
| `transactions`      | `valor` sempre > 0 — o sinal vem do `tipo`.                                 |

**Saldo atual de uma conta** = `saldo_inicial + Σ receitas − Σ despesas`.

**Conta padrão do bot**: a conta mais antiga do owner (menor `id`), a menos que
o comando traga `@nomeDaConta`.
