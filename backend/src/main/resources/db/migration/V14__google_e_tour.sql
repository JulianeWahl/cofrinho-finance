-- Entrar com Google e o tour de boas-vindas.

-- conta só do Google ainda não tem senha (cria uma pelo "Esqueci a senha")
ALTER TABLE owner ALTER COLUMN senha_hash DROP NOT NULL;

-- a conta Google ligada (o "sub" do token, que não muda mesmo se o e-mail mudar)
ALTER TABLE owner ADD COLUMN google_sub VARCHAR(255);
CREATE UNIQUE INDEX ux_owner_google_sub ON owner (google_sub) WHERE google_sub IS NOT NULL;

-- quando viu (ou pulou) o tour; quem já usava o cofrinho não precisa dele
ALTER TABLE owner ADD COLUMN tour_visto_em TIMESTAMPTZ;
UPDATE owner SET tour_visto_em = now();
