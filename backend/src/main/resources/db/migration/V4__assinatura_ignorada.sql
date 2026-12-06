-- "Não é assinatura": cobranças repetidas que o usuário dispensou (ex.: aluguel).
-- A detecção automática passa a pular esses itens, e eles não entram nos totais.
ALTER TABLE recurring_payment
    ADD COLUMN ignorada BOOLEAN NOT NULL DEFAULT FALSE;

-- ignorada implica inativa
ALTER TABLE recurring_payment
    ADD CONSTRAINT ck_recurring_ignorada_inativa CHECK (NOT ignorada OR NOT ativo);
