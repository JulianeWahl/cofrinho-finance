-- =============================================================================
-- V2: cartões, categorias em grupos, transferências, parcelamentos,
--     transações ocultas, origem/importação e assinaturas.
--
-- Escrita para rodar sobre bancos com dados reais: nada é apagado e as
-- categorias são localizadas pelo nome (o usuário pode ter criado outras).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- account: tipo da conta e dados de cartão de crédito
--
-- Cartão é uma conta como as outras: compras são DESPESA nela (o saldo fica
-- negativo = dívida) e o pagamento da fatura é uma transferência da conta
-- corrente para o cartão.
-- -----------------------------------------------------------------------------
ALTER TABLE account
    ADD COLUMN tipo            VARCHAR(10)   NOT NULL DEFAULT 'CORRENTE',
    ADD COLUMN instituicao     VARCHAR(60),
    ADD COLUMN limite          NUMERIC(15,2),
    ADD COLUMN dia_fechamento  SMALLINT,
    ADD COLUMN dia_vencimento  SMALLINT,
    ADD CONSTRAINT ck_account_tipo CHECK (tipo IN ('CORRENTE', 'POUPANCA', 'CARTEIRA', 'CARTAO')),
    ADD CONSTRAINT ck_account_cartao CHECK (
        (tipo = 'CARTAO'
            AND limite IS NOT NULL AND limite >= 0
            AND dia_fechamento BETWEEN 1 AND 31
            AND dia_vencimento BETWEEN 1 AND 31)
        OR
        (tipo <> 'CARTAO'
            AND limite IS NULL AND dia_fechamento IS NULL AND dia_vencimento IS NULL));

-- -----------------------------------------------------------------------------
-- category: dois níveis (grupo -> subcategoria) e ícone (emoji)
--
-- Grupo = categoria sem parent. Transações podem usar grupo ou subcategoria;
-- os relatórios somam a subcategoria no grupo. A regra "só dois níveis e mesmo
-- tipo do grupo" fica no serviço (CHECK não enxerga outras linhas).
-- -----------------------------------------------------------------------------
ALTER TABLE category
    ADD COLUMN parent_id  BIGINT REFERENCES category (id) ON DELETE RESTRICT,
    ADD COLUMN icone      VARCHAR(16),
    ADD CONSTRAINT ck_category_parent CHECK (parent_id IS NULL OR parent_id <> id);

-- O nome passa a ser único dentro do mesmo grupo (ou entre os grupos).
DROP INDEX uq_category_nome_tipo;
CREATE UNIQUE INDEX uq_category_nome_tipo ON category (COALESCE(parent_id, 0), LOWER(nome), tipo);
CREATE INDEX ix_category_parent ON category (parent_id);

-- Novos grupos (só se ainda não existir um grupo com o mesmo nome).
INSERT INTO category (nome, tipo)
SELECT v.nome, v.tipo
FROM (VALUES ('Alimentação', 'DESPESA'),
             ('Casa',        'DESPESA'),
             ('Compras',     'DESPESA')) AS v (nome, tipo)
WHERE NOT EXISTS (SELECT 1 FROM category c
                  WHERE c.parent_id IS NULL AND LOWER(c.nome) = LOWER(v.nome) AND c.tipo = v.tipo);

-- Categorias padrão viram subcategorias dos grupos novos (ids preservados,
-- então as transações existentes continuam apontando para elas).
UPDATE category c
SET parent_id = g.id
FROM category g
WHERE g.parent_id IS NULL AND g.tipo = 'DESPESA' AND c.tipo = 'DESPESA' AND c.parent_id IS NULL
  AND (   (LOWER(g.nome) = 'alimentação' AND LOWER(c.nome) IN ('mercado', 'restaurante'))
       OR (LOWER(g.nome) = 'casa'        AND LOWER(c.nome) IN ('moradia', 'contas')));

-- Ícones das categorias padrão.
UPDATE category c
SET icone = v.icone
FROM (VALUES ('alimentação',   'DESPESA', '🍴'),
             ('mercado',       'DESPESA', '🛒'),
             ('restaurante',   'DESPESA', '🍽️'),
             ('casa',          'DESPESA', '🏠'),
             ('moradia',       'DESPESA', '🔑'),
             ('contas',        'DESPESA', '💡'),
             ('transporte',    'DESPESA', '🚗'),
             ('saúde',         'DESPESA', '💊'),
             ('educação',      'DESPESA', '📚'),
             ('lazer',         'DESPESA', '🎬'),
             ('assinaturas',   'DESPESA', '📺'),
             ('compras',       'DESPESA', '🛍️'),
             ('outros',        'DESPESA', '📦'),
             ('salário',       'RECEITA', '💼'),
             ('freelance',     'RECEITA', '💻'),
             ('investimentos', 'RECEITA', '📈'),
             ('outros',        'RECEITA', '💰')) AS v (nome, tipo, icone)
WHERE LOWER(c.nome) = v.nome AND c.tipo = v.tipo AND c.icone IS NULL;

-- -----------------------------------------------------------------------------
-- installment_plan: compra parcelada. Cada parcela é uma transação própria
-- (com a data em que cai), ligada ao plano por installment_plan_id.
-- -----------------------------------------------------------------------------
CREATE TABLE installment_plan (
    id              BIGSERIAL     PRIMARY KEY,
    account_id      BIGINT        NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    descricao       VARCHAR(255)  NOT NULL,
    valor_total     NUMERIC(15,2) NOT NULL,
    total_parcelas  SMALLINT      NOT NULL,
    data_compra     DATE          NOT NULL,
    criado_em       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_installment_valor    CHECK (valor_total > 0),
    CONSTRAINT ck_installment_parcelas CHECK (total_parcelas BETWEEN 2 AND 120)
);

CREATE INDEX ix_installment_account ON installment_plan (account_id);

-- -----------------------------------------------------------------------------
-- recurring_payment: vira a base das assinaturas
--
-- dia_do_mes continua sendo o "dia âncora" (evita que 31 vire 30 para sempre
-- depois de um mês curto); proxima_cobranca é a data concreta da próxima.
-- -----------------------------------------------------------------------------
ALTER TABLE recurring_payment
    ADD COLUMN periodicidade     VARCHAR(7) NOT NULL DEFAULT 'MENSAL',
    ADD COLUMN proxima_cobranca  DATE,
    ADD COLUMN detectada         BOOLEAN    NOT NULL DEFAULT FALSE,
    ADD CONSTRAINT ck_recurring_periodicidade CHECK (periodicidade IN ('MENSAL', 'ANUAL'));

-- Próxima cobrança = dia âncora deste mês (limitado ao último dia), ou do
-- próximo mês se já passou.
UPDATE recurring_payment r
SET proxima_cobranca = CASE WHEN d.este_mes >= CURRENT_DATE THEN d.este_mes ELSE d.proximo_mes END
FROM (
    SELECT id,
           (date_trunc('month', CURRENT_DATE)::date
               + (LEAST(dia_do_mes,
                        EXTRACT(DAY FROM date_trunc('month', CURRENT_DATE) + INTERVAL '1 month - 1 day')::int) - 1))
               AS este_mes,
           ((date_trunc('month', CURRENT_DATE) + INTERVAL '1 month')::date
               + (LEAST(dia_do_mes,
                        EXTRACT(DAY FROM date_trunc('month', CURRENT_DATE) + INTERVAL '2 months - 1 day')::int) - 1))
               AS proximo_mes
    FROM recurring_payment
) d
WHERE d.id = r.id;

ALTER TABLE recurring_payment ALTER COLUMN proxima_cobranca SET NOT NULL;

-- -----------------------------------------------------------------------------
-- transactions
--
--   oculta               fora dos relatórios (entradas/saídas/categorias), mas
--                        continua contando no saldo — o dinheiro se moveu.
--   transfer_id          as duas pernas de uma transferência compartilham o
--                        mesmo UUID (DESPESA na origem, RECEITA no destino).
--                        Também ficam fora dos relatórios e podem não ter
--                        categoria.
--   installment_plan_id  parcela de uma compra parcelada (+ parcela_numero).
--   recurring_payment_id cobrança de uma assinatura.
--   origem / id_externo  de onde veio o lançamento; id_externo evita importar
--                        o mesmo lançamento duas vezes (OFX, Open Finance).
-- -----------------------------------------------------------------------------
ALTER TABLE transactions
    ALTER COLUMN category_id DROP NOT NULL,
    ADD COLUMN oculta               BOOLEAN     NOT NULL DEFAULT FALSE,
    ADD COLUMN transfer_id          UUID,
    ADD COLUMN installment_plan_id  BIGINT      REFERENCES installment_plan (id)  ON DELETE CASCADE,
    ADD COLUMN parcela_numero       SMALLINT,
    ADD COLUMN recurring_payment_id BIGINT      REFERENCES recurring_payment (id) ON DELETE SET NULL,
    ADD COLUMN origem               VARCHAR(8)  NOT NULL DEFAULT 'MANUAL',
    ADD COLUMN id_externo           VARCHAR(120),
    ADD CONSTRAINT ck_transactions_categoria CHECK (category_id IS NOT NULL OR transfer_id IS NOT NULL),
    ADD CONSTRAINT ck_transactions_parcela   CHECK ((installment_plan_id IS NULL) = (parcela_numero IS NULL)
                                                    AND (parcela_numero IS NULL OR parcela_numero >= 1)),
    ADD CONSTRAINT ck_transactions_origem    CHECK (origem IN ('MANUAL', 'TELEGRAM', 'OFX', 'PLUGGY'));

CREATE INDEX ix_transactions_transfer  ON transactions (transfer_id)          WHERE transfer_id IS NOT NULL;
CREATE INDEX ix_transactions_recurring ON transactions (recurring_payment_id) WHERE recurring_payment_id IS NOT NULL;
CREATE UNIQUE INDEX uq_transactions_parcela ON transactions (installment_plan_id, parcela_numero)
    WHERE installment_plan_id IS NOT NULL;
CREATE UNIQUE INDEX uq_transactions_externo ON transactions (account_id, id_externo)
    WHERE id_externo IS NOT NULL;
