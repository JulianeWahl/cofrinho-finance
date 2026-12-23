-- =============================================================================
-- V11: Potes
-- Um pote separa, só no cofrinho, quanto do seu dinheiro é para cada objetivo
-- (o saldo das contas não muda). Cada aporte ou retirada é um movimento. O pote
-- RESERVA não tem movimentos: ele acompanha a reserva de emergência do Patrimônio.
-- =============================================================================

CREATE TABLE pote (
    id            BIGSERIAL     PRIMARY KEY,
    owner_id      BIGINT        NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    tipo          VARCHAR(10)   NOT NULL DEFAULT 'COMUM',
    nome          VARCHAR(60)   NOT NULL,
    icone         VARCHAR(30)   NOT NULL,
    cor           VARCHAR(20),
    moeda         VARCHAR(3)    NOT NULL,
    -- na RESERVA a meta vem do Patrimônio (meses da meta × gasto médio)
    meta          NUMERIC(15, 2),
    -- mês do prazo (dia 1), opcional
    prazo         DATE,
    -- quando chegou na meta (o aviso sai uma vez; cair abaixo limpa)
    concluido_em  TIMESTAMPTZ,
    criado_em     TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT ck_pote_tipo CHECK (tipo IN ('COMUM', 'RESERVA')),
    CONSTRAINT ck_pote_moeda CHECK (moeda IN ('BRL', 'EUR')),
    CONSTRAINT ck_pote_meta CHECK ((tipo = 'RESERVA' AND meta IS NULL) OR (tipo = 'COMUM' AND meta > 0)),
    CONSTRAINT ck_pote_reserva_brl CHECK (tipo = 'COMUM' OR moeda = 'BRL'),
    CONSTRAINT ck_pote_prazo_dia1 CHECK (prazo IS NULL OR extract(day FROM prazo) = 1),
    CONSTRAINT uq_pote_id_owner UNIQUE (id, owner_id)
);
CREATE INDEX ix_pote_owner ON pote (owner_id);
CREATE UNIQUE INDEX uq_pote_nome ON pote (owner_id, lower(nome));
CREATE UNIQUE INDEX uq_pote_reserva ON pote (owner_id) WHERE tipo = 'RESERVA';

CREATE TABLE pote_movimento (
    id          BIGSERIAL     PRIMARY KEY,
    pote_id     BIGINT        NOT NULL,
    owner_id    BIGINT        NOT NULL,
    -- positivo guarda, negativo retira (na moeda do pote)
    valor       NUMERIC(15, 2) NOT NULL,
    origem      VARCHAR(10)   NOT NULL,
    descricao   VARCHAR(120),
    data        DATE          NOT NULL,
    criado_em   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT ck_pote_movimento_valor CHECK (valor <> 0),
    CONSTRAINT ck_pote_movimento_origem CHECK (origem IN ('APP', 'TELEGRAM')),
    CONSTRAINT fk_pote_movimento_mesmo_dono
        FOREIGN KEY (pote_id, owner_id) REFERENCES pote (id, owner_id) ON DELETE CASCADE
);
CREATE INDEX ix_pote_movimento_pote ON pote_movimento (pote_id, data DESC, id DESC);
CREATE INDEX ix_pote_movimento_owner_origem ON pote_movimento (owner_id, origem, id DESC);
