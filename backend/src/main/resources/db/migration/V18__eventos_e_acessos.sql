-- =============================================================================
-- V18: o mínimo para as métricas do Admin (etapa 22b)
--
-- O que se guarda, e nada além disso:
--   acesso_diario  um "usou o app neste dia" por pessoa (sem hora, sem IP,
--                  sem aparelho, sem o que foi feito)
--   evento         marcos do começo de uso (cadastrou, confirmou o e-mail,
--                  criou a 1ª conta, fez o 1º lançamento, importou o 1º OFX,
--                  conectou um banco, ligou o bot), uma vez por pessoa, e
--                  cada login (só a data e hora)
--   email_enviado  quantos e-mails saíram por dia (para o limite do Brevo)
--
-- Nenhuma tabela daqui tem valor, descrição, conta ou categoria: as métricas
-- são números agregados. Apagar a conta apaga os eventos e acessos dela.
--
-- Os marcos são gravados por gatilhos no próprio banco, então nenhum caminho
-- (app, bot, OFX, Open Finance) fica de fora.
-- =============================================================================

CREATE TABLE acesso_diario (
    owner_id BIGINT NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    dia      DATE   NOT NULL,
    PRIMARY KEY (owner_id, dia)
);
CREATE INDEX ix_acesso_diario_dia ON acesso_diario (dia);

CREATE TABLE evento (
    id       BIGSERIAL   PRIMARY KEY,
    owner_id BIGINT      NOT NULL REFERENCES owner (id) ON DELETE CASCADE,
    tipo     VARCHAR(20) NOT NULL,
    detalhe  VARCHAR(10),
    em       TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_evento_tipo CHECK (tipo IN ('CADASTRO', 'EMAIL_CONFIRMADO', 'PRIMEIRA_CONTA',
        'PRIMEIRO_LANCAMENTO', 'PRIMEIRO_OFX', 'BANCO_CONECTADO', 'BOT_VINCULADO', 'LOGIN')),
    CONSTRAINT ck_evento_detalhe CHECK (detalhe IS NULL OR detalhe IN ('EMAIL', 'GOOGLE'))
);
-- marco acontece uma vez só por pessoa; login pode repetir
CREATE UNIQUE INDEX uq_evento_marco ON evento (owner_id, tipo) WHERE tipo <> 'LOGIN';
CREATE INDEX ix_evento_tipo_em ON evento (tipo, em);

CREATE TABLE email_enviado (
    dia   DATE    PRIMARY KEY,
    total INTEGER NOT NULL
);

-- ----------------------------------------------------------------------------- gatilhos

CREATE FUNCTION marco(p_owner BIGINT, p_tipo VARCHAR, p_detalhe VARCHAR, p_em TIMESTAMPTZ) RETURNS VOID AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM evento WHERE owner_id = p_owner AND tipo = p_tipo) THEN
        INSERT INTO evento (owner_id, tipo, detalhe, em) VALUES (p_owner, p_tipo, p_detalhe, p_em)
        ON CONFLICT DO NOTHING;
    END IF;
END $$ LANGUAGE plpgsql;

CREATE FUNCTION ev_owner_novo() RETURNS TRIGGER AS $$
BEGIN
    PERFORM marco(NEW.id, 'CADASTRO', CASE WHEN NEW.google_sub IS NULL THEN 'EMAIL' ELSE 'GOOGLE' END, NEW.criado_em);
    IF NEW.email_confirmado_em IS NOT NULL THEN
        PERFORM marco(NEW.id, 'EMAIL_CONFIRMADO', NULL, NEW.email_confirmado_em);
    END IF;
    IF NEW.telegram_chat_id IS NOT NULL THEN
        PERFORM marco(NEW.id, 'BOT_VINCULADO', NULL, NEW.criado_em);
    END IF;
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER tg_ev_owner_novo AFTER INSERT ON owner FOR EACH ROW EXECUTE FUNCTION ev_owner_novo();

CREATE FUNCTION ev_owner_muda() RETURNS TRIGGER AS $$
BEGIN
    IF OLD.email_confirmado_em IS NULL AND NEW.email_confirmado_em IS NOT NULL THEN
        PERFORM marco(NEW.id, 'EMAIL_CONFIRMADO', NULL, NEW.email_confirmado_em);
    END IF;
    IF OLD.telegram_chat_id IS NULL AND NEW.telegram_chat_id IS NOT NULL THEN
        PERFORM marco(NEW.id, 'BOT_VINCULADO', NULL, now());
    END IF;
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER tg_ev_owner_muda AFTER UPDATE OF email_confirmado_em, telegram_chat_id ON owner
    FOR EACH ROW EXECUTE FUNCTION ev_owner_muda();

CREATE FUNCTION ev_conta() RETURNS TRIGGER AS $$
BEGIN
    PERFORM marco(NEW.owner_id, 'PRIMEIRA_CONTA', NULL, now());
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER tg_ev_conta AFTER INSERT ON account FOR EACH ROW EXECUTE FUNCTION ev_conta();

CREATE FUNCTION ev_lancamento() RETURNS TRIGGER AS $$
BEGIN
    PERFORM marco(NEW.owner_id, 'PRIMEIRO_LANCAMENTO', NULL, NEW.criado_em);
    IF NEW.origem = 'OFX' THEN
        PERFORM marco(NEW.owner_id, 'PRIMEIRO_OFX', NULL, NEW.criado_em);
    END IF;
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER tg_ev_lancamento AFTER INSERT ON transactions FOR EACH ROW EXECUTE FUNCTION ev_lancamento();

CREATE FUNCTION ev_banco() RETURNS TRIGGER AS $$
BEGIN
    PERFORM marco(NEW.owner_id, 'BANCO_CONECTADO', NULL, NEW.criado_em);
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER tg_ev_banco AFTER INSERT ON bank_connection FOR EACH ROW EXECUTE FUNCTION ev_banco();

CREATE FUNCTION ev_login() RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO evento (owner_id, tipo, em) VALUES (NEW.owner_id, 'LOGIN', NEW.criada_em);
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER tg_ev_login AFTER INSERT ON sessao FOR EACH ROW EXECUTE FUNCTION ev_login();

-- ----------------------------------------------------------------------------- o que já existia
-- Datas aproximadas: antes da V18 nada disso era anotado. O método do cadastro
-- sai de "tem Google ligado", então quem criou com senha e ligou o Google
-- depois aparece como Google. A 1ª conta usa a data do 1º lançamento (a
-- tabela de contas não tem data).

INSERT INTO evento (owner_id, tipo, detalhe, em)
SELECT id, 'CADASTRO', CASE WHEN google_sub IS NULL THEN 'EMAIL' ELSE 'GOOGLE' END, criado_em FROM owner;

INSERT INTO evento (owner_id, tipo, em)
SELECT id, 'EMAIL_CONFIRMADO', email_confirmado_em FROM owner WHERE email_confirmado_em IS NOT NULL;

INSERT INTO evento (owner_id, tipo, em)
SELECT o.id, 'PRIMEIRA_CONTA', COALESCE((SELECT min(t.criado_em) FROM transactions t WHERE t.owner_id = o.id), o.criado_em)
FROM owner o WHERE EXISTS (SELECT 1 FROM account a WHERE a.owner_id = o.id);

INSERT INTO evento (owner_id, tipo, em)
SELECT owner_id, 'PRIMEIRO_LANCAMENTO', min(criado_em) FROM transactions GROUP BY owner_id;

INSERT INTO evento (owner_id, tipo, em)
SELECT owner_id, 'PRIMEIRO_OFX', min(criado_em) FROM transactions WHERE origem = 'OFX' GROUP BY owner_id;

INSERT INTO evento (owner_id, tipo, em)
SELECT owner_id, 'BANCO_CONECTADO', min(criado_em) FROM bank_connection GROUP BY owner_id;

INSERT INTO evento (owner_id, tipo, em)
SELECT o.id, 'BOT_VINCULADO',
       COALESCE((SELECT min(v.usado_em) FROM telegram_vinculo v WHERE v.owner_id = o.id), o.criado_em)
FROM owner o WHERE o.telegram_chat_id IS NOT NULL;

INSERT INTO evento (owner_id, tipo, em)
SELECT owner_id, 'LOGIN', criada_em FROM sessao;

-- dias de uso que as sessões guardadas ainda mostram (a do login e a do último uso)
INSERT INTO acesso_diario (owner_id, dia)
SELECT owner_id, (criada_em AT TIME ZONE 'America/Sao_Paulo')::date FROM sessao
UNION
SELECT owner_id, (ultimo_uso_em AT TIME ZONE 'America/Sao_Paulo')::date FROM sessao
ON CONFLICT DO NOTHING;
