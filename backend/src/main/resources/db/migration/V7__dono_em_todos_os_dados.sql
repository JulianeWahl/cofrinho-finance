-- Multiusuário: todo dado tem dono (owner_id), e o próprio banco impede misturar
-- dados de donos diferentes (um lançamento não aponta para a conta nem para a
-- categoria de outra pessoa).
--
-- Categorias deixam de ser de todo mundo: cada usuário tem as suas. As linhas com
-- owner_id nulo são o MODELO, copiado para cada usuário novo.

-- ---------------------------------------------------------------- categorias

ALTER TABLE category ADD COLUMN owner_id BIGINT REFERENCES owner (id) ON DELETE CASCADE;

-- nomes únicos por dono (e no modelo)
DROP INDEX uq_category_nome_tipo;
CREATE UNIQUE INDEX uq_category_nome_tipo
    ON category (COALESCE(owner_id, 0), COALESCE(parent_id, 0), LOWER(nome), tipo);
CREATE INDEX ix_category_owner ON category (owner_id);

-- As categorias de hoje ficam com o primeiro usuário (o dono da instalação).
UPDATE category SET owner_id = (SELECT MIN(id) FROM owner);

-- Os outros usuários (se houver) ganham uma cópia, e os dados deles passam a usá-la.
DO $$
DECLARE
    primeiro BIGINT := (SELECT MIN(id) FROM owner);
    o        RECORD;
    c        RECORD;
    nova     BIGINT;
BEGIN
    CREATE TEMP TABLE mapa_categoria (antiga BIGINT PRIMARY KEY, nova BIGINT NOT NULL) ON COMMIT DROP;
    FOR o IN SELECT id FROM owner WHERE id <> primeiro ORDER BY id LOOP
        DELETE FROM mapa_categoria;
        -- grupos antes das subcategorias, para o parent já ter sido copiado
        FOR c IN SELECT * FROM category WHERE owner_id = primeiro ORDER BY (parent_id IS NOT NULL), id LOOP
            INSERT INTO category (nome, tipo, parent_id, icone, icone_antigo, cor, owner_id)
            VALUES (c.nome, c.tipo, (SELECT m.nova FROM mapa_categoria m WHERE m.antiga = c.parent_id),
                    c.icone, c.icone_antigo, c.cor, o.id)
            RETURNING id INTO nova;
            INSERT INTO mapa_categoria VALUES (c.id, nova);
        END LOOP;
        UPDATE transactions t SET category_id = m.nova
        FROM mapa_categoria m, account a
        WHERE t.category_id = m.antiga AND a.id = t.account_id AND a.owner_id = o.id;
        UPDATE recurring_payment r SET category_id = m.nova
        FROM mapa_categoria m, account a
        WHERE r.category_id = m.antiga AND a.id = r.account_id AND a.owner_id = o.id;
    END LOOP;
END $$;

-- Banco sem nenhum usuário: as categorias semeadas viram o modelo; senão, o modelo é
-- montado do zero (as do primeiro usuário podem ter sido personalizadas).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM owner) THEN
        INSERT INTO category (nome, tipo, icone) VALUES
            ('Alimentação', 'DESPESA', 'talheres'), ('Casa', 'DESPESA', 'casa'),
            ('Transporte', 'DESPESA', 'carro'), ('Saúde', 'DESPESA', 'remedio'),
            ('Educação', 'DESPESA', 'livros'), ('Lazer', 'DESPESA', 'cinema'),
            ('Assinaturas', 'DESPESA', 'tv'), ('Compras', 'DESPESA', 'sacola'),
            ('Outros', 'DESPESA', 'caixa'),
            ('Salário', 'RECEITA', 'maleta'), ('Freelance', 'RECEITA', 'notebook'),
            ('Investimentos', 'RECEITA', 'grafico'), ('Outros', 'RECEITA', 'dinheiro');
        INSERT INTO category (nome, tipo, icone, parent_id)
        SELECT v.nome, 'DESPESA', v.icone, g.id
        FROM (VALUES ('Mercado', 'carrinho', 'Alimentação'), ('Restaurante', 'prato', 'Alimentação'),
                     ('Moradia', 'chave', 'Casa'), ('Contas', 'lampada', 'Casa')) AS v (nome, icone, grupo)
        JOIN category g ON g.owner_id IS NULL AND g.parent_id IS NULL AND g.tipo = 'DESPESA' AND g.nome = v.grupo;
    END IF;
END $$;

-- ---------------------------------------------------------------- dono em toda tabela

ALTER TABLE transactions      ADD COLUMN owner_id BIGINT;
ALTER TABLE recurring_payment ADD COLUMN owner_id BIGINT;
ALTER TABLE installment_plan  ADD COLUMN owner_id BIGINT;
ALTER TABLE bank_connection_account ADD COLUMN owner_id BIGINT;

UPDATE transactions t      SET owner_id = a.owner_id FROM account a WHERE a.id = t.account_id;
UPDATE recurring_payment r SET owner_id = a.owner_id FROM account a WHERE a.id = r.account_id;
UPDATE installment_plan p  SET owner_id = a.owner_id FROM account a WHERE a.id = p.account_id;
UPDATE bank_connection_account b SET owner_id = c.owner_id FROM bank_connection c WHERE c.id = b.connection_id;

ALTER TABLE transactions      ALTER COLUMN owner_id SET NOT NULL;
ALTER TABLE recurring_payment ALTER COLUMN owner_id SET NOT NULL;
ALTER TABLE installment_plan  ALTER COLUMN owner_id SET NOT NULL;
ALTER TABLE bank_connection_account ALTER COLUMN owner_id SET NOT NULL;

CREATE INDEX ix_transactions_owner      ON transactions (owner_id);
CREATE INDEX ix_recurring_owner         ON recurring_payment (owner_id);
CREATE INDEX ix_installment_owner       ON installment_plan (owner_id);
CREATE INDEX ix_bank_connection_account_owner ON bank_connection_account (owner_id);

-- ---------------------------------------------------------------- travas entre donos
-- "(x_id, owner_id) aponta para (id, owner_id)": o item ligado precisa ser do mesmo dono.
-- Com x_id nulo a trava não se aplica (MATCH SIMPLE), como a ligação opcional pede.

ALTER TABLE account         ADD CONSTRAINT uq_account_id_owner         UNIQUE (id, owner_id);
ALTER TABLE category        ADD CONSTRAINT uq_category_id_owner        UNIQUE (id, owner_id);
ALTER TABLE installment_plan ADD CONSTRAINT uq_installment_id_owner    UNIQUE (id, owner_id);
ALTER TABLE recurring_payment ADD CONSTRAINT uq_recurring_id_owner     UNIQUE (id, owner_id);
ALTER TABLE bank_connection ADD CONSTRAINT uq_bank_connection_id_owner UNIQUE (id, owner_id);

ALTER TABLE category
    ADD CONSTRAINT fk_category_parent_mesmo_dono
        FOREIGN KEY (parent_id, owner_id) REFERENCES category (id, owner_id);

ALTER TABLE transactions
    ADD CONSTRAINT fk_transactions_conta_mesmo_dono
        FOREIGN KEY (account_id, owner_id) REFERENCES account (id, owner_id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_transactions_categoria_mesmo_dono
        FOREIGN KEY (category_id, owner_id) REFERENCES category (id, owner_id),
    ADD CONSTRAINT fk_transactions_parcelamento_mesmo_dono
        FOREIGN KEY (installment_plan_id, owner_id) REFERENCES installment_plan (id, owner_id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_transactions_assinatura_mesmo_dono
        FOREIGN KEY (recurring_payment_id, owner_id) REFERENCES recurring_payment (id, owner_id) ON DELETE SET NULL (recurring_payment_id);

ALTER TABLE recurring_payment
    ADD CONSTRAINT fk_recurring_conta_mesmo_dono
        FOREIGN KEY (account_id, owner_id) REFERENCES account (id, owner_id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_recurring_categoria_mesmo_dono
        FOREIGN KEY (category_id, owner_id) REFERENCES category (id, owner_id);

ALTER TABLE installment_plan
    ADD CONSTRAINT fk_installment_conta_mesmo_dono
        FOREIGN KEY (account_id, owner_id) REFERENCES account (id, owner_id) ON DELETE CASCADE;

ALTER TABLE bank_connection_account
    ADD CONSTRAINT fk_bank_connection_account_conexao_mesmo_dono
        FOREIGN KEY (connection_id, owner_id) REFERENCES bank_connection (id, owner_id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_bank_connection_account_conta_mesmo_dono
        FOREIGN KEY (account_id, owner_id) REFERENCES account (id, owner_id) ON DELETE SET NULL (account_id);
