-- Etapa 22a: papel do usuário, desativar conta, login recente, modo de cadastro e registro do admin.
-- Nada é apagado: a coluna "admin" vira "papel" (quem era admin continua ADMIN).

ALTER TABLE owner ADD COLUMN papel VARCHAR(5) NOT NULL DEFAULT 'USER';
UPDATE owner SET papel = 'ADMIN' WHERE admin;
ALTER TABLE owner ADD CONSTRAINT ck_owner_papel CHECK (papel IN ('USER', 'ADMIN'));
ALTER TABLE owner DROP COLUMN admin;

-- desativada: não entra mais (senha, Google, código nem bot); os dados ficam
ALTER TABLE owner ADD COLUMN desativado_em TIMESTAMPTZ;

-- quando a pessoa provou quem é nesta sessão (login ou senha de novo): ações sensíveis do admin
-- pedem que tenha sido há pouco
ALTER TABLE sessao ADD COLUMN confirmada_em TIMESTAMPTZ;
UPDATE sessao SET confirmada_em = criada_em;
ALTER TABLE sessao ALTER COLUMN confirmada_em SET NOT NULL;

-- uma linha só: o modo de cadastro escolhido no Admin (vazio: vale o CADASTRO do .env)
CREATE TABLE configuracao (
    id            SMALLINT    PRIMARY KEY DEFAULT 1,
    modo_cadastro VARCHAR(8),
    atualizado_em TIMESTAMPTZ,
    CONSTRAINT ck_configuracao_uma CHECK (id = 1),
    CONSTRAINT ck_configuracao_modo CHECK (modo_cadastro IN ('ABERTO', 'CONVITE', 'FECHADO'))
);
INSERT INTO configuracao (id) VALUES (1);

-- registro das ações do admin: só leitura pela API (não há rota que altere ou apague)
CREATE TABLE acao_admin (
    id         BIGSERIAL    PRIMARY KEY,
    admin_id   BIGINT       REFERENCES owner (id) ON DELETE SET NULL,
    admin_nome VARCHAR(60)  NOT NULL,
    acao       VARCHAR(30)  NOT NULL,
    alvo_id    BIGINT,
    alvo       VARCHAR(254),
    detalhe    VARCHAR(200),
    em         TIMESTAMPTZ  NOT NULL
);
CREATE INDEX ix_acao_admin_em ON acao_admin (em DESC);
