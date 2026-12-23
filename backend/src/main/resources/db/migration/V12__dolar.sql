-- Dólar (USD) como terceira moeda. Nenhum dado muda: só as regras passam a aceitar USD.

ALTER TABLE account DROP CONSTRAINT ck_account_moeda;
ALTER TABLE account ADD CONSTRAINT ck_account_moeda CHECK (moeda IN ('BRL', 'EUR', 'USD'));

ALTER TABLE investimento DROP CONSTRAINT ck_investimento_moeda;
ALTER TABLE investimento ADD CONSTRAINT ck_investimento_moeda CHECK (moeda IN ('BRL', 'EUR', 'USD'));

-- o pote Reserva continua só em reais (ck_pote_reserva_brl fica como está)
ALTER TABLE pote DROP CONSTRAINT ck_pote_moeda;
ALTER TABLE pote ADD CONSTRAINT ck_pote_moeda CHECK (moeda IN ('BRL', 'EUR', 'USD'));

-- PTAX do dólar no cache das séries do Banco Central
ALTER TABLE indice DROP CONSTRAINT ck_indice_serie;
ALTER TABLE indice ADD CONSTRAINT ck_indice_serie CHECK (serie IN ('CDI', 'IPCA', 'EUR', 'USD'));

-- foto mensal do que está investido em dólar (meses antigos: zero, não havia dólar)
ALTER TABLE patrimonio_mensal ADD COLUMN investido_usd NUMERIC(15, 2) NOT NULL DEFAULT 0;
