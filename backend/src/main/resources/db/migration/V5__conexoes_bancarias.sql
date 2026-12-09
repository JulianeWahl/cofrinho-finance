-- Open Finance pela Pluggy: cada "item" é um login num banco; cada conta dele
-- (corrente, cartão) pode ser ligada a uma conta do cofrinho, que passa a
-- receber os lançamentos automaticamente (origem PLUGGY, id_externo = id da Pluggy).
CREATE TABLE bank_connection (
    id            BIGSERIAL    PRIMARY KEY,
    owner_id      BIGINT       NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    item_id       VARCHAR(64)  NOT NULL UNIQUE,
    banco         VARCHAR(120) NOT NULL,
    status        VARCHAR(32)  NOT NULL,
    erro          VARCHAR(500),
    ultima_sync   TIMESTAMPTZ,
    criado_em     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX ix_bank_connection_owner ON bank_connection (owner_id);

CREATE TABLE bank_connection_account (
    id                BIGSERIAL     PRIMARY KEY,
    connection_id     BIGINT        NOT NULL REFERENCES bank_connection (id) ON DELETE CASCADE,
    pluggy_account_id VARCHAR(64)   NOT NULL UNIQUE,
    nome              VARCHAR(160)  NOT NULL,
    numero            VARCHAR(64),
    tipo              VARCHAR(16)   NOT NULL,
    moeda             VARCHAR(3),
    saldo             NUMERIC(15, 2),
    -- conta do cofrinho que recebe os lançamentos (nula = ainda não ligada)
    account_id        BIGINT        REFERENCES account (id) ON DELETE SET NULL,
    CONSTRAINT ck_bank_connection_account_tipo CHECK (tipo IN ('BANK', 'CREDIT'))
);

CREATE UNIQUE INDEX uq_bank_connection_account_destino ON bank_connection_account (account_id)
    WHERE account_id IS NOT NULL;
