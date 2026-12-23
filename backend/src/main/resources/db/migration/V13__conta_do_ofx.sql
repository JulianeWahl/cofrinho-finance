-- Identificador da conta no banco, lido do OFX (BANKID + ACCTID): reimportar um extrato
-- cai na mesma conta mesmo se o nome do banco vier diferente ("Nubank" x "NU PAGAMENTOS").
ALTER TABLE account ADD COLUMN ofx_chave VARCHAR(80);
CREATE UNIQUE INDEX ux_account_ofx_chave ON account (owner_id, ofx_chave) WHERE ofx_chave IS NOT NULL;
