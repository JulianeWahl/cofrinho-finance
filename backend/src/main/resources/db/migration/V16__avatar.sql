-- Avatar de gatinho (1 a 10). Cada usuário que já existe ganha um sorteado, fixo daqui para
-- frente; os novos também nascem com um sorteado (o default e o construtor do Owner). Nada é apagado.
ALTER TABLE owner ADD COLUMN avatar SMALLINT NOT NULL DEFAULT (1 + floor(random() * 10))::smallint;
ALTER TABLE owner ADD CONSTRAINT ck_owner_avatar CHECK (avatar BETWEEN 1 AND 10);
