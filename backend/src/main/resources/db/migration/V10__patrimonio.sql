-- =============================================================================
-- V10: Patrimônio
-- Investimentos (vindos do banco pela Pluggy ou cadastrados à mão), o que conta
-- como reserva de emergência, uma foto por mês do que está investido (para a
-- evolução) e o cache das séries do Banco Central (CDI, IPCA e euro PTAX).
-- =============================================================================

CREATE TABLE investimento (
    id              BIGSERIAL     PRIMARY KEY,
    owner_id        BIGINT        NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    origem          VARCHAR(10)   NOT NULL,
    nome            VARCHAR(120)  NOT NULL,
    tipo            VARCHAR(20)   NOT NULL,
    moeda           VARCHAR(3)    NOT NULL,
    -- quanto vale hoje
    valor           NUMERIC(15, 2) NOT NULL,
    -- quanto foi aplicado e quando (opcionais: sem eles não dá para comparar com o CDI)
    valor_aplicado  NUMERIC(15, 2),
    data_aplicacao  DATE,
    vencimento      DATE,
    -- texto livre, como o banco mostra: "110% do CDI", "IPCA + 6%"
    taxa            VARCHAR(60),
    reserva         BOOLEAN       NOT NULL DEFAULT false,
    -- só os que vêm do banco
    connection_id   BIGINT,
    pluggy_id       VARCHAR(64)   UNIQUE,
    atualizado_em   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    criado_em       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT ck_investimento_origem CHECK (origem IN ('MANUAL', 'PLUGGY')),
    CONSTRAINT ck_investimento_tipo CHECK (tipo IN ('RENDA_FIXA', 'TESOURO', 'FUNDO', 'ACOES', 'PREVIDENCIA',
                                                    'CRIPTO', 'CONTA_REMUNERADA', 'OUTRO')),
    CONSTRAINT ck_investimento_moeda CHECK (moeda IN ('BRL', 'EUR')),
    CONSTRAINT ck_investimento_valor CHECK (valor >= 0),
    CONSTRAINT ck_investimento_aplicado CHECK (valor_aplicado IS NULL OR valor_aplicado > 0),
    -- do banco: tem conexão e id da Pluggy; manual: nenhum dos dois
    CONSTRAINT ck_investimento_pluggy CHECK ((origem = 'PLUGGY') = (pluggy_id IS NOT NULL AND connection_id IS NOT NULL)),
    -- a conexão é do mesmo dono; desconectar o banco apaga o que veio dele
    CONSTRAINT fk_investimento_conexao_mesmo_dono
        FOREIGN KEY (connection_id, owner_id) REFERENCES bank_connection (id, owner_id) ON DELETE CASCADE
);
CREATE INDEX ix_investimento_owner ON investimento (owner_id);
CREATE INDEX ix_investimento_vencimento ON investimento (owner_id, vencimento) WHERE vencimento IS NOT NULL;

-- Reserva de emergência: quais contas entram nela e quantos meses de gastos ela deveria cobrir.
ALTER TABLE account ADD COLUMN reserva BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE owner ADD COLUMN reserva_meta_meses SMALLINT NOT NULL DEFAULT 6
    CONSTRAINT ck_owner_reserva_meta CHECK (reserva_meta_meses BETWEEN 1 AND 36);

-- Uma foto por mês do que estava investido, em cada moeda. O saldo das contas não
-- precisa de foto: ele sai dos lançamentos para qualquer data.
CREATE TABLE patrimonio_mensal (
    owner_id        BIGINT        NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    mes             DATE          NOT NULL,
    investido_brl   NUMERIC(15, 2) NOT NULL,
    investido_eur   NUMERIC(15, 2) NOT NULL,
    atualizado_em   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    PRIMARY KEY (owner_id, mes),
    CONSTRAINT ck_patrimonio_mensal_dia1 CHECK (extract(day FROM mes) = 1)
);

-- Cache das séries do Banco Central (SGS). Igual para todo mundo, sem dono.
CREATE TABLE indice (
    serie   VARCHAR(10)    NOT NULL,
    data    DATE           NOT NULL,
    valor   NUMERIC(18, 8) NOT NULL,
    PRIMARY KEY (serie, data),
    CONSTRAINT ck_indice_serie CHECK (serie IN ('CDI', 'IPCA', 'EUR'))
);

-- Quando cada série foi buscada pela última vez (com sucesso ou não), para não
-- chamar o Banco Central mais de uma vez por dia nem insistir quando ele cai.
CREATE TABLE indice_busca (
    serie        VARCHAR(10)  PRIMARY KEY,
    tentativa_em TIMESTAMPTZ  NOT NULL,
    sucesso_em   TIMESTAMPTZ
);
