-- =============================================================================
-- cofrinho-finance — V1: schema inicial (PostgreSQL 17)
--
-- Migrações versionadas pelo Flyway (db/migration). Nunca edite uma migração já
-- aplicada: crie a próxima (V3__..., V4__...). O Hibernate roda com
-- ddl-auto=validate, então as entidades JPA precisam bater com o resultado.
--
-- Bancos criados antes do Flyway (com o antigo creation.sql, idêntico a esta V1)
-- são reconhecidos via baseline-on-migrate na versão 1.
--
-- Convenções:
--   * Valores monetários: NUMERIC(15,2)  <->  BigDecimal no Java.
--   * "Enums" como VARCHAR + CHECK (mapeados com @Enumerated(STRING)),
--     o que evita atrito do Hibernate com tipos ENUM nativos do Postgres.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- owner: dono das contas (usuário do dashboard e do bot)
-- -----------------------------------------------------------------------------
CREATE TABLE owner (
    id                BIGSERIAL    PRIMARY KEY,
    nome              VARCHAR(100) NOT NULL,
    email             VARCHAR(255) NOT NULL,
    senha_hash        VARCHAR(100) NOT NULL,              -- BCrypt
    telegram_chat_id  BIGINT,                             -- chat autorizado no bot
    CONSTRAINT uq_owner_email            UNIQUE (email),
    CONSTRAINT uq_owner_telegram_chat_id UNIQUE (telegram_chat_id)
);

-- -----------------------------------------------------------------------------
-- account: contas (carteira, banco, cartão...) em BRL ou EUR
-- -----------------------------------------------------------------------------
CREATE TABLE account (
    id             BIGSERIAL     PRIMARY KEY,
    owner_id       BIGINT        NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    nome           VARCHAR(60)   NOT NULL,
    moeda          VARCHAR(3)    NOT NULL,
    saldo_inicial  NUMERIC(15,2) NOT NULL DEFAULT 0,
    CONSTRAINT ck_account_moeda      CHECK (moeda IN ('BRL', 'EUR')),
    CONSTRAINT uq_account_owner_nome UNIQUE (owner_id, nome)
);

CREATE INDEX ix_account_owner ON account (owner_id);

-- -----------------------------------------------------------------------------
-- category: categorias de despesa/receita
-- -----------------------------------------------------------------------------
CREATE TABLE category (
    id    BIGSERIAL   PRIMARY KEY,
    nome  VARCHAR(60) NOT NULL,
    tipo  VARCHAR(7)  NOT NULL,
    CONSTRAINT ck_category_tipo CHECK (tipo IN ('DESPESA', 'RECEITA'))
);

-- Nome único por tipo, sem diferenciar maiúsculas/minúsculas
-- ("Mercado" e "mercado" são a mesma categoria de despesa).
CREATE UNIQUE INDEX uq_category_nome_tipo ON category (LOWER(nome), tipo);

-- -----------------------------------------------------------------------------
-- recurring_payment: pagamentos recorrentes (aluguel, assinaturas...)
-- -----------------------------------------------------------------------------
CREATE TABLE recurring_payment (
    id           BIGSERIAL     PRIMARY KEY,
    account_id   BIGINT        NOT NULL REFERENCES account (id)  ON DELETE CASCADE,
    category_id  BIGINT        NOT NULL REFERENCES category (id) ON DELETE RESTRICT,
    descricao    VARCHAR(255)  NOT NULL,
    valor        NUMERIC(15,2) NOT NULL,
    dia_do_mes   SMALLINT      NOT NULL,
    ativo        BOOLEAN       NOT NULL DEFAULT TRUE,
    CONSTRAINT ck_recurring_valor CHECK (valor > 0),
    CONSTRAINT ck_recurring_dia   CHECK (dia_do_mes BETWEEN 1 AND 31)
);

CREATE INDEX ix_recurring_account ON recurring_payment (account_id);

-- -----------------------------------------------------------------------------
-- transactions: lançamentos (valor sempre positivo; o sinal vem do tipo)
-- -----------------------------------------------------------------------------
CREATE TABLE transactions (
    id           BIGSERIAL     PRIMARY KEY,
    account_id   BIGINT        NOT NULL REFERENCES account (id)  ON DELETE CASCADE,
    category_id  BIGINT        NOT NULL REFERENCES category (id) ON DELETE RESTRICT,
    tipo         VARCHAR(7)    NOT NULL,
    valor        NUMERIC(15,2) NOT NULL,
    descricao    VARCHAR(255),
    data         DATE          NOT NULL DEFAULT CURRENT_DATE,
    criado_em    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_transactions_tipo  CHECK (tipo IN ('DESPESA', 'RECEITA')),
    CONSTRAINT ck_transactions_valor CHECK (valor > 0)
);

-- Consultas do dashboard filtram quase sempre por conta + período.
CREATE INDEX ix_transactions_account_data ON transactions (account_id, data);
CREATE INDEX ix_transactions_category     ON transactions (category_id);

-- -----------------------------------------------------------------------------
-- Seed: categorias padrão (sem dados sensíveis).
-- O owner NÃO é criado aqui: o backend cria o usuário inicial a partir das
-- variáveis de ambiente (senha com BCrypt), para não haver segredo no SQL.
-- -----------------------------------------------------------------------------
INSERT INTO category (nome, tipo) VALUES
    ('Mercado',      'DESPESA'),
    ('Restaurante',  'DESPESA'),
    ('Transporte',   'DESPESA'),
    ('Moradia',      'DESPESA'),
    ('Contas',       'DESPESA'),
    ('Saúde',        'DESPESA'),
    ('Educação',     'DESPESA'),
    ('Lazer',        'DESPESA'),
    ('Assinaturas',  'DESPESA'),
    ('Outros',       'DESPESA'),
    ('Salário',      'RECEITA'),
    ('Freelance',    'RECEITA'),
    ('Investimentos','RECEITA'),
    ('Outros',       'RECEITA');
