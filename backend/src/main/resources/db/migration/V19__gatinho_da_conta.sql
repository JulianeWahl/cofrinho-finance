-- Cada conta e cada cartão tem um dos 10 gatinhos dos avatares (1 a 10).
-- As contas que já existem ganham um gatinho diferente do avatar do dono e, enquanto houver
-- gatinho livre, sem repetir entre as contas dele (são 9 livres; a 10ª conta volta a repetir).
-- Nada é apagado: só uma coluna nova, preenchida.

ALTER TABLE account ADD COLUMN gatinho SMALLINT;

WITH livres AS (
    SELECT o.id AS owner_id, g AS gatinho,
           row_number() OVER (PARTITION BY o.id ORDER BY random()) - 1 AS pos,
           count(*) OVER (PARTITION BY o.id) AS quantos
    FROM owner o
    CROSS JOIN generate_series(1, 10) AS g
    WHERE g <> o.avatar
),
contas AS (
    SELECT a.id, a.owner_id, row_number() OVER (PARTITION BY a.owner_id ORDER BY a.id) - 1 AS ordem
    FROM account a
)
UPDATE account a
SET gatinho = l.gatinho
FROM contas c
JOIN livres l ON l.owner_id = c.owner_id AND l.pos = c.ordem % l.quantos
WHERE a.id = c.id;

ALTER TABLE account ALTER COLUMN gatinho SET NOT NULL;
-- conta inserida direto no banco (sem o app) também nasce com um gatinho, como o avatar do dono
ALTER TABLE account ALTER COLUMN gatinho SET DEFAULT (1 + floor(random() * 10))::smallint;
ALTER TABLE account ADD CONSTRAINT ck_account_gatinho CHECK (gatinho BETWEEN 1 AND 10);
