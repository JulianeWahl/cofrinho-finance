-- update_id do Telegram já processados. O Telegram reenvia o mesmo update se o webhook demora ou
-- falha; guardar no banco (e não só na memória) evita lançar um gasto duas vezes mesmo depois de o
-- servidor reiniciar ou acordar. Linhas com mais de 7 dias são apagadas: o Telegram desiste antes disso.
CREATE TABLE telegram_update (
    update_id   BIGINT      PRIMARY KEY,
    recebido_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
