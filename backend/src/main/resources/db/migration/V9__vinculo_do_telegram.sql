-- =============================================================================
-- V9: vínculo do bot do Telegram por usuário
-- No app (Configurações > Bot), "Vincular" gera um código de 6 dígitos que vale
-- 10 minutos; mandar "/vincular 123456" ao bot liga aquele chat à conta.
-- O código é procurado por ele mesmo, então fica guardado como HMAC-SHA256
-- (chave = JWT_SECRET), nunca em claro.
-- =============================================================================
CREATE TABLE telegram_vinculo (
    id          BIGSERIAL    PRIMARY KEY,
    owner_id    BIGINT       NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    codigo_hash VARCHAR(64)  NOT NULL,
    criado_em   TIMESTAMPTZ  NOT NULL,
    expira_em   TIMESTAMPTZ  NOT NULL,
    usado_em    TIMESTAMPTZ
);
CREATE INDEX ix_vinculo_codigo ON telegram_vinculo (codigo_hash) WHERE usado_em IS NULL;
CREATE INDEX ix_vinculo_owner ON telegram_vinculo (owner_id);
