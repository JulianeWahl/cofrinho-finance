-- 21e: limites de entrada (inventário em docs/limites.md).
--
-- 1) Descrição original das importações: a descrição exibida tem até 140 caracteres
--    (com "…" quando cortada); o texto do banco, até 500, fica guardado aqui e não é exibido.
ALTER TABLE transactions ADD COLUMN descricao_original varchar(500);

-- 2) Os mesmos limites da tela e da API, conferidos também no banco.
--    Só valem para linhas novas: o que já existia fica como está e continua podendo ser
--    editado (ex.: esconder um lançamento antigo de descrição longa, ou um parcelamento em 60x).
--    Por isso cada regra tem "id <= <maior id de hoje> OR ...".
DO $$
DECLARE
    t bigint; i bigint; r bigint; a bigint; o bigint; p bigint; m bigint; v bigint;
BEGIN
    SELECT coalesce(max(id), 0) INTO t FROM transactions;
    SELECT coalesce(max(id), 0) INTO i FROM installment_plan;
    SELECT coalesce(max(id), 0) INTO r FROM recurring_payment;
    SELECT coalesce(max(id), 0) INTO a FROM account;
    SELECT coalesce(max(id), 0) INTO o FROM owner;
    SELECT coalesce(max(id), 0) INTO p FROM pote;
    SELECT coalesce(max(id), 0) INTO m FROM pote_movimento;
    SELECT coalesce(max(id), 0) INTO v FROM investimento;

    EXECUTE format('ALTER TABLE transactions ADD CONSTRAINT ck_transactions_limites CHECK (id <= %s OR ('
        || 'coalesce(char_length(descricao), 0) <= 140 AND valor <= 999999999.99 AND data >= DATE ''2000-01-01''))', t);
    EXECUTE format('ALTER TABLE installment_plan ADD CONSTRAINT ck_installment_limites CHECK (id <= %s OR ('
        || 'char_length(descricao) <= 140 AND valor_total <= 999999999.99 AND total_parcelas <= 48))', i);
    EXECUTE format('ALTER TABLE recurring_payment ADD CONSTRAINT ck_recurring_limites CHECK (id <= %s OR ('
        || 'char_length(descricao) <= 140 AND valor <= 999999999.99))', r);
    EXECUTE format('ALTER TABLE account ADD CONSTRAINT ck_account_limites CHECK (id <= %s OR ('
        || 'abs(saldo_inicial) <= 999999999.99 AND coalesce(limite, 0) <= 999999999.99))', a);
    EXECUTE format('ALTER TABLE owner ADD CONSTRAINT ck_owner_limites CHECK (id <= %s OR ('
        || 'char_length(nome) <= 60 AND char_length(email) <= 254))', o);
    EXECUTE format('ALTER TABLE pote ADD CONSTRAINT ck_pote_limites CHECK (id <= %s OR coalesce(meta, 0) <= 999999999.99)', p);
    EXECUTE format('ALTER TABLE pote_movimento ADD CONSTRAINT ck_pote_movimento_limites CHECK (id <= %s OR abs(valor) <= 999999999.99)', m);
    EXECUTE format('ALTER TABLE investimento ADD CONSTRAINT ck_investimento_limites CHECK (id <= %s OR ('
        || 'valor <= 999999999.99 AND coalesce(valor_aplicado, 0) <= 999999999.99))', v);
END $$;
