# Modelo de dados

O schema é versionado com Flyway em
[`backend/src/main/resources/db/migration`](../backend/src/main/resources/db/migration):

| Migração | Conteúdo |
|---|---|
| `V1__schema_inicial.sql` | owner, account, category, recurring_payment, transactions + categorias padrão |
| `V2__modelo_v2.sql` | cartões, categorias em grupos, transferências, parcelamentos, transações ocultas, origem/importação, assinaturas |

```
owner 1───N account 1───N transactions N───1 category ──┐ parent (grupo)
                │  │            │   │                   └─┘
                │  │            │   └──N───1 installment_plan N───1 account
                │  └──N recurring_payment 1───N transactions
```

| Tabela | Observações |
|---|---|
| `owner` | `email` e `telegram_chat_id` únicos; senha em BCrypt (`senha_hash`). `avatar` (V16): o gatinho, 1 a 10, sorteado ao criar (quem já existia ganhou um sorteado, fixo). |
| `account` | `moeda` ∈ {BRL, EUR}; `tipo` ∈ {CORRENTE, POUPANCA, CARTEIRA, CARTAO}; nome único por owner. **Cartão** exige `limite`, `dia_fechamento` e `dia_vencimento` (e só ele pode tê-los). |
| `category` | Global; `tipo` ∈ {DESPESA, RECEITA}; dois níveis: **grupo** (`parent_id` nulo) e **subcategoria**. Nome único dentro do mesmo grupo. `icone` é um emoji. |
| `installment_plan` | Compra parcelada: `valor_total`, `total_parcelas` (2–120 nos antigos; 2–48 nos novos, ver `docs/limites.md`), `data_compra`. `transactions.descricao_original`: texto inteiro de uma importação quando a descrição exibida foi cortada em 140. |
| `recurring_payment` | Assinatura/recorrência: `periodicidade` ∈ {MENSAL, ANUAL}, `proxima_cobranca`, `dia_do_mes` (dia âncora), `detectada` (criada automaticamente), `ativo`. |
| `transactions` | `valor` sempre > 0 — o sinal vem do `tipo`. Ver abaixo. |
| `owner.papel` (V17) | USER ou ADMIN (quem tinha `admin = true` virou ADMIN). `desativado_em`: conta desativada pelo admin; não entra mais, os dados ficam. |
| `configuracao` (V17) | Uma linha só: o `modo_cadastro` escolhido no Admin (o `CADASTRO` do .env é só o padrão). |
| `acao_admin` (V17) | Registro das ações do admin: quem (`admin_id`, `admin_nome`), o quê (`acao`, `alvo`, `detalhe`) e quando. Só acréscimo. |
| `acesso_diario` (V18) | `(owner_id, dia)`: a pessoa usou o app naquele dia. Sem hora, sem IP. |
| `evento` (V18) | Marcos do começo de uso (CADASTRO com método EMAIL/GOOGLE, EMAIL_CONFIRMADO, PRIMEIRA_CONTA, PRIMEIRO_LANCAMENTO, PRIMEIRO_OFX, BANCO_CONECTADO, BOT_VINCULADO), uma vez por pessoa, e cada LOGIN. Gravados por gatilhos no banco. |
| `email_enviado` (V18) | Total de e-mails por dia. |

## Transações

| Coluna | Significado |
|---|---|
| `category_id` | Obrigatória, exceto em transferências. |
| `transfer_id` | As duas pernas de uma transferência compartilham o mesmo UUID: DESPESA na origem, RECEITA no destino. O pagamento da fatura do cartão é uma transferência da conta corrente para o cartão. |
| `oculta` | Escondida dos relatórios. |
| `installment_plan_id` + `parcela_numero` | Parcela de uma compra parcelada; cada parcela é uma transação na data em que cai. Não se repetem no mesmo plano. |
| `recurring_payment_id` | Cobrança de uma assinatura. |
| `origem` / `id_externo` | MANUAL, TELEGRAM, OFX ou PLUGGY. `id_externo` é único por conta e impede importar o mesmo lançamento duas vezes. |

## Regras de cálculo

- **Saldo de uma conta** = `saldo_inicial + Σ receitas − Σ despesas`, contando **tudo**.
- **Relatórios** (entradas, saídas, categorias, mensal) ignoram transferências e transações ocultas:
  transferir dinheiro entre as próprias contas não é ganho nem gasto.
- **Cartão**: compras são despesas no cartão, cujo saldo fica negativo (a dívida).
  `limite disponível = limite + saldo`.
- **Conta padrão do bot**: a conta mais antiga do owner (menor `id`), a menos que o comando traga
  `@nomeDaConta`.
