-- =============================================================================
-- V8: contas de usuário (cadastro, e-mail confirmado, sessões, códigos e convites)
-- =============================================================================

ALTER TABLE owner
    ADD COLUMN admin               BOOLEAN     NOT NULL DEFAULT FALSE,
    ADD COLUMN email_confirmado_em TIMESTAMPTZ,
    ADD COLUMN criado_em           TIMESTAMPTZ NOT NULL DEFAULT now();

-- Quem já existia foi criado pelo .env: o e-mail vale como confirmado e o primeiro vira admin.
UPDATE owner SET email_confirmado_em = now();
UPDATE owner SET admin = TRUE WHERE id = (SELECT MIN(id) FROM owner);

-- -----------------------------------------------------------------------------
-- sessao: uma linha por login. O JWT leva um identificador aleatório (claim "sid");
-- aqui fica só o SHA-256 dele. Sair ou trocar a senha revoga a sessão e o token
-- deixa de valer na hora, mesmo antes de expirar.
-- -----------------------------------------------------------------------------
CREATE TABLE sessao (
    id            BIGSERIAL    PRIMARY KEY,
    owner_id      BIGINT       NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    token_hash    VARCHAR(64)  NOT NULL,
    aparelho      VARCHAR(200),
    criada_em     TIMESTAMPTZ  NOT NULL,
    ultimo_uso_em TIMESTAMPTZ  NOT NULL,
    expira_em     TIMESTAMPTZ  NOT NULL,
    revogada_em   TIMESTAMPTZ,
    CONSTRAINT uq_sessao_token UNIQUE (token_hash)
);
CREATE INDEX ix_sessao_owner_ativa ON sessao (owner_id) WHERE revogada_em IS NULL;

-- -----------------------------------------------------------------------------
-- codigo_email: códigos de 6 dígitos (confirmar e-mail, criar senha nova).
-- Guardados só como hash BCrypt; valem 10 minutos, uma vez, com até 5 tentativas.
-- -----------------------------------------------------------------------------
CREATE TABLE codigo_email (
    id          BIGSERIAL    PRIMARY KEY,
    owner_id    BIGINT       NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    finalidade  VARCHAR(20)  NOT NULL,
    codigo_hash VARCHAR(100) NOT NULL,
    criado_em   TIMESTAMPTZ  NOT NULL,
    expira_em   TIMESTAMPTZ  NOT NULL,
    tentativas  INTEGER      NOT NULL DEFAULT 0,
    usado_em    TIMESTAMPTZ,
    CONSTRAINT ck_codigo_finalidade CHECK (finalidade IN ('CONFIRMAR_EMAIL', 'REDEFINIR_SENHA')),
    CONSTRAINT ck_codigo_tentativas CHECK (tentativas BETWEEN 0 AND 5)
);
CREATE INDEX ix_codigo_owner ON codigo_email (owner_id, finalidade, criado_em DESC);

-- -----------------------------------------------------------------------------
-- convite: link de cadastro gerado por um admin (CADASTRO=CONVITE).
-- O link leva um token aleatório; aqui fica só o SHA-256 dele.
-- -----------------------------------------------------------------------------
CREATE TABLE convite (
    id          BIGSERIAL    PRIMARY KEY,
    token_hash  VARCHAR(64)  NOT NULL,
    criado_por  BIGINT       NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    email       VARCHAR(255),
    criado_em   TIMESTAMPTZ  NOT NULL,
    expira_em   TIMESTAMPTZ  NOT NULL,
    usado_em    TIMESTAMPTZ,
    usado_por   BIGINT       REFERENCES owner (id) ON DELETE SET NULL,
    CONSTRAINT uq_convite_token UNIQUE (token_hash)
);
CREATE INDEX ix_convite_criado_por ON convite (criado_por, criado_em DESC);
