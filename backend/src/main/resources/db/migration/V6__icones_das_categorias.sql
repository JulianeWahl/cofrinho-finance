-- Ícones próprios no lugar dos emojis.
-- category.icone passa a guardar a chave do ícone (ex.: 'carrinho'), que o app desenha e o
-- bot troca por um emoji (IconeCatalogo). O emoji de antes fica em icone_antigo, para dar
-- para voltar atrás. category.cor guarda a cor do tile (null = cor padrão do ícone).

ALTER TABLE category
    ADD COLUMN icone_antigo VARCHAR(16),
    ADD COLUMN cor          VARCHAR(16);

UPDATE category SET icone_antigo = icone WHERE icone IS NOT NULL;

-- compara sem o "seletor de variação" (U+FE0F), que alguns teclados põem e outros não
UPDATE category c
SET icone = v.chave
FROM (VALUES ('🛒', 'carrinho'), ('🍞', 'carrinho'), ('🥦', 'carrinho'),
             ('🍽️', 'prato'), ('🍔', 'prato'), ('🍝', 'prato'), ('🍣', 'prato'),
             ('🍴', 'talheres'),
             ('☕', 'cafe'),
             ('🍕', 'pizza'),
             ('🍺', 'bebida'), ('🍷', 'bebida'), ('🍻', 'bebida'),
             ('🏠', 'casa'), ('🏡', 'casa'), ('🏢', 'casa'),
             ('🔑', 'chave'),
             ('💡', 'lampada'), ('⚡', 'lampada'), ('💧', 'lampada'),
             ('📶', 'internet'), ('📱', 'internet'), ('🌐', 'internet'),
             ('🧾', 'recibo'), ('📄', 'recibo'),
             ('🔧', 'ferramenta'), ('🛠️', 'ferramenta'), ('🔨', 'ferramenta'),
             ('🧹', 'limpeza'), ('🧼', 'limpeza'),
             ('🚗', 'carro'), ('🚕', 'carro'), ('🚙', 'carro'), ('🅿️', 'carro'),
             ('⛽', 'combustivel'),
             ('🚌', 'onibus'), ('🚇', 'onibus'), ('🚲', 'onibus'),
             ('✈️', 'aviao'), ('🧳', 'aviao'), ('🏖️', 'aviao'),
             ('🏥', 'hospital'), ('🩺', 'hospital'), ('🦷', 'hospital'),
             ('💊', 'remedio'),
             ('🏋️', 'academia'), ('⚽', 'academia'), ('🧘', 'academia'),
             ('💄', 'beleza'), ('💅', 'beleza'), ('💇', 'beleza'),
             ('📚', 'livros'), ('📖', 'livros'),
             ('🎓', 'formatura'), ('🏫', 'formatura'),
             ('🎬', 'cinema'), ('🎭', 'cinema'), ('🍿', 'cinema'),
             ('🎮', 'jogo'),
             ('🎵', 'musica'), ('🎧', 'musica'), ('🎸', 'musica'),
             ('📺', 'tv'),
             ('🛍️', 'sacola'),
             ('👕', 'roupa'), ('👗', 'roupa'), ('👟', 'roupa'),
             ('🎁', 'presente'), ('🎉', 'presente'),
             ('🐶', 'cachorro'), ('🐕', 'cachorro'), ('🦴', 'cachorro'),
             ('🐱', 'gato'), ('🐈', 'gato'),
             ('👶', 'bebe'), ('🍼', 'bebe'),
             ('📦', 'caixa'),
             ('💼', 'maleta'),
             ('💻', 'notebook'), ('🖥️', 'notebook'),
             ('📈', 'grafico'), ('📊', 'grafico'),
             ('💰', 'dinheiro'), ('💵', 'dinheiro'), ('💸', 'dinheiro'), ('🪙', 'dinheiro'),
             ('🏦', 'banco'), ('💳', 'banco'),
             ('🌱', 'planta'), ('🌿', 'planta'), ('🌻', 'planta'),
             ('🏷️', 'etiqueta')) AS v (emoji, chave)
WHERE c.icone_antigo IS NOT NULL
  AND replace(c.icone_antigo, U&'\FE0F', '') = replace(v.emoji, U&'\FE0F', '');

-- emoji que não está na lista: etiqueta (o emoji de antes continua em icone_antigo)
UPDATE category
SET icone = 'etiqueta'
WHERE icone_antigo IS NOT NULL AND icone = icone_antigo;
