# Padrão visual do cofrinho (redesign "Editorial")

Referência: `cofrinho-arte/mockups/1-login.png` (direção B no computador, A no celular) e
`cofrinho-arte/mockups/2-panorama.png` (direção "A) Editorial" no computador e a versão de celular).
**O Panorama é o padrão para todas as telas.** Telas sem mockup seguem estas regras e os componentes abaixo.

Continua valendo tudo do design system atual (`frontend/src/index.css`): tokens semânticos, nada de cor
fora do `index.css`, nada de classe arbitrária do Tailwind, escala de texto fechada, tema claro equivalente.

---

## 1. Princípios

1. **Um ponto de foco por área.** Cada bloco tem uma coisa principal (um número, um aviso, um gráfico);
   o resto fica menor e mais apagado.
2. **Respiro.** Mais espaço entre blocos do que dentro deles. Espaço resolve hierarquia antes de cor ou borda.
3. **Contenção.** Nada de patinhas, ondas ou enfeites. O mascote 3D só nos lugares grandes (entrada,
   vazios, erro, tour). A única exceção é o **fundo mesclado** (seção 2.1, decisão de 2026-12-23): degradês
   muito sutis, nunca atrás de texto com contraste abaixo de 4,5:1.
4. **Cor com função.** Rosa só em ação e destaque (botão principal, aba ativa, link, item ativo).
   Dourado só em detalhe mínimo (a moeda do gatinho). Verde e vermelho só para dinheiro e variação,
   sempre com sinal.
5. **Nenhuma funcionalidade some.** Redesenho muda a forma, não tira nada.

## 2. Fundo, superfícies e bordas

| Camada | Escuro | Claro | Uso |
|---|---|---|---|
| `bg` | gray-950 (#0e0e11) | gray-50 | cor de base da página (com o fundo mesclado por cima) |
| `surface` | gray-900 (#16161a) | branco | superfícies lisas (menus, janelas, campos) |
| `card-topo` → `card-base` | gray-850 → entre 900 e 950 | branco → quase gray-50 | degradê dos cards |
| `surface-raised` | gray-850 | branco | item em destaque dentro de um card (aviso principal, cartão) |
| `border` | gray-750 | gray-200 | contorno de card (1px) e divisórias finas |

- **Card** = `fundo-card` (degradê vertical leve, mais claro em cima) + `border` 1px + `radius-card`
  (20px). Sombra só no claro (`shadow-raised`); no escuro, a borda já separa.
- **Divisória fina**: 1px `border`, vertical entre números de uma faixa e horizontal entre linhas de lista.
  Não vai até a borda do card: para no padding (inset).
### 2.1 Fundo mesclado (vale em todas as telas)

- **Página** (`fundo-mesclado`, no `body`): sobre `bg`, duas manchas radiais muito leves, fixas ao rolar.
  Rosa (`brand-500`, 9% no claro e 11% no escuro) no canto de cima à esquerda; roxo (`cat-7`, 7% e 10%)
  no canto de baixo à direita. No claro fica branco com um toque rosado nos cantos.
- **Card herói** (`card-heroi`, só o Patrimônio do Panorama): acabamento do gráfico 7D/1M. Degradê interno
  (`heroi-topo` → `heroi-base`), brilho rosa em cima à esquerda, borda de 1,5px que clareia para baixo
  e halo rosa leve em volta. É o **único** card com brilho forte.
- **Demais cards** (`fundo-card`): degradê vertical bem leve e borda fina de 1px. Sem brilho.
- **Contraste**: todo texto sobre esses fundos tem ≥ 4,5:1 (medido no Patrimônio: menor valor 5,1:1).
- Com cores forçadas (Windows), os degradês somem sozinhos e ficam cores do sistema.

### 2.2 Ícones de categoria (vale em todas as telas)

- **Toda** categoria aparece com a sua ilustração 3D de gatinho (`CategoryTile`), sempre sobre o
  fundinho claro (`fundo-ilustracao`), inclusive nas listas do Extrato e nos chips de subcategoria.
  Não existe mais ícone de traço de categoria nem cor por categoria (a coluna `cor` fica no banco, sem uso).
- Arquivos em `assets/categorias`, em 48, 96 e 192 px; a ligação é pela chave do ícone. Chave
  desconhecida usa a etiqueta (a de "Outros").
- Especiais no lugar da categoria: `transferencia`, `pagamento-fatura` (transferência que vai para um
  cartão), `entrada` e `saida` (sem categoria).
- Os ícones de **interface** (menu, setas, olhinho, editar, lixeira, filtros) continuam de traço.

### 2.3 Equilíbrio de colunas

- **Card não estica.** Cada card tem a altura do próprio conteúdo (`items-start` na grade). Se um
  lado ficar mais alto, o outro não acompanha, para não sobrar buraco vazio no fim do card.
- **Exceção: o card do Patrimônio** no topo do Panorama. Ele tem sempre a mesma altura da coluna de
  avisos ao lado ("O cofrinho notou"). A linha usa `items-stretch` e o card usa `h-full`, com o
  conteúdo centralizado na vertical. O teste `test/patrimonioHeroi.test.tsx` protege essa exceção.
- Entre blocos da página: 20px (`space-y-5`), inclusive entre o cabeçalho e o primeiro bloco.

## 3. Espaçamento (base 4px)

| Onde | Valor |
|---|---|
| Entre blocos da página | 24px (`gap-6`); 32px antes de uma seção nova |
| Padding de card | 24px no computador, 20px no celular |
| Entre título do card e conteúdo | 16px |
| Linha de lista | 12px vertical, alvo de toque ≥ 44px |
| Largura máxima do conteúdo | `max-w-6xl` (1152px), como hoje |

## 4. Tipografia e hierarquia

Inter, a mesma escala fechada (caption, body, title, h2, h1, display, hero).

| Papel | Token | Exemplo |
|---|---|---|
| Número-herói | `valor-heroi`: até 64px, numa linha só (no celular diminui para caber) | Patrimônio R$ 39.222,75 |
| Título da tela | `h1` | "Extrato", "Parcelas" (igual ao nome da aba) |
| Número de destaque de card | `h2` | R$ 6.850,00 em "Ritmo de gastos" |
| Valor numa faixa / título de card | `title` | Saldo R$ 12.430,00; "Cartões" |
| Texto e itens de lista | `body` | "1 assinatura ativa" |
| Rótulo, legenda, data | `caption` (mínimo 12px) | "Saldo", "O cofrinho notou" |

- **Título = nome da aba**, com uma exceção: a **Visão geral** do Panorama usa a saudação ("Boa noite, Ana") como título e "Veja como o seu dinheiro está se comportando." como subtítulo. Nenhuma outra tela tem saudação, e nada de "Bem-vinda/Bem-vindo".
- Números sempre `tabular-nums`. Valores em lista alinhados à direita.
- Rótulo acima do número, em `text-muted`; o número em `text`.
- **Mudança de token**: o `hero` sobe de 43px para **56px** (3.5rem, altura de linha 1.05), para o número-herói
  ter o peso do mockup. No celular o herói usa `display` (34px).

## 5. Dinheiro e variação

- Entrada: verde (`positive`) com **"+"**. Saída: vermelho (`negative`) com **"−"** (sinal de menos, U+2212).
  Sempre, inclusive em fluxo do mês, faixa de números e listas.
- Saldo e patrimônio (estoque, não fluxo) ficam em `text`; negativo fica vermelho com "−".
- Variação percentual: badge pequeno com seta e sinal. A cor diz se é **bom** (verde) ou **ruim** (vermelho)
  para a pessoa: gasto caindo é bom.
- "Esconder valores" (olhinho) continua valendo em todos os números.

## 6. Componentes do padrão

Cada um vira um componente reutilizável em `components/ui` (ou `components/padrao`), com teste de
acessibilidade (axe) e entrada na vitrine (`dev/VitrineTela`).

### 6.1 Cabeçalho de página (`CabecalhoDaPagina`)
- Esquerda: título `h1` + subtítulo `body` `text-muted` (uma linha).
- Direita: **uma** ação ou controle (seletor de mês, "Novo pote"…), alinhado ao topo do título.
- Celular: título e subtítulo; o controle desce para uma linha própria, largura total (seletor de mês em pílula).
- Substitui o `PageHeader` atual (mesma API, mais o espaço da ação).

### 6.2 Número-herói (`NumeroHeroi`)
- Rótulo `title` `text-muted` com ícone de ajuda opcional; valor com `valor-heroi`; linha de apoio `body`
  ("Você também tem € 8.398,48 · ver em €", o link em rosa), quando há outra moeda e a conversão
  está desligada.
- `valor-heroi` (em `index.css`) é o único tamanho fora da escala fechada. Ele vai de `h1` a 4rem
  (64px), acompanha a largura do card (`@container`) e o comprimento do valor (`--digitos`), e nunca
  quebra linha.
- No card herói (`card-heroi`), da altura da coluna de avisos, com o conteúdo centralizado na vertical.

### 6.3 Faixa de números (`FaixaDeNumeros`)
- Um card só, com N células separadas por divisórias verticais finas.
- Célula: ícone 16px `text-muted` (não rosa) + rótulo `caption`; valor `title` embaixo.
- Celular: grade 2×2 com divisória vertical e horizontal.
- Substitui o `OverviewKpis` (4 cards soltos).
- "Limite disponível" soma os mesmos cartões do bloco Cartões (os da moeda da aba), qualquer que seja
  o filtro de conta: os dois números nunca se contradizem.

### 6.4 Lista de avisos com seta (`ListaDeAvisos`)
- Aviso principal em `surface-raised`: ícone em quadradinho suave (verde, vermelho ou neutro conforme o
  sentido), sobrelinha "O cofrinho notou" `caption`, texto `body` semibold, seta à direita.
- Os demais: linhas `body` com ícone `text-muted`, divisória fina entre elas e seta à direita.
- A linha inteira é o alvo do clique (link para a tela do assunto).
- Celular: principal em largura total; os 2 seguintes lado a lado em blocos pequenos.
- Substitui o `InsightHero`.

### 6.5 Barra de filtros compacta (`BarraDeFiltros`)
- Uma linha: busca (campo com ícone) + menus (Conta, Categoria, Tipo…) + interruptor "Ocultas" + limpar.
- Menus do design system (botão + lista em popover), nunca `<select>` nativo.
- Celular: busca em largura total; os filtros viram um botão "Filtros (N)" que abre uma folha de baixo.

### 6.6 Lista agrupada por dia (`ListaPorDia`)
- Cabeçalho do dia: data `caption` à esquerda ("Hoje · 22 de dez"), total do dia à direita; fica grudado
  no topo ao rolar.
- Linha: ilustração 3D da categoria (36px, ver 2.2), descrição `body` + linha de apoio `caption` (conta · categoria),
  valor à direita colorido com sinal.
- Divisória fina entre linhas; sem card por linha.
- Listas longas continuam rápidas (paginação/virtualização atual mantida).

### 6.7 Card de gráfico (`CardDeGrafico`)
- Título `title`, subtítulo `caption` `text-muted`, número `h2` + badge de variação, gráfico na largura toda.
- Grade e eixos bem apagados; a série principal em rosa; comparação em cinza.
- O "Ritmo de gastos" mantém o **gráfico de área** atual.

### 6.8 Estado vazio (`EmptyState`, já existe)
- Ilustração (mascote 3D ou cena), título `title`, texto `body` `text-muted`, **uma** ação principal.

### 6.9 Barra de baixo do celular (`BarraDeBaixo`)
- 5 posições: Panorama, Extrato, **"+"** (central), Cartões, Mais.
- "+": círculo 56px rosa, ícone na cor `on-brand`, um pouco acima da barra; abre o lançamento rápido
  (folha de baixo; funcionalidade nova, detalhada no plano do Panorama).
- "Mais": folha de baixo com Patrimônio, Potes, Bot e Configurações.
- Item ativo em `brand-text` com rótulo; respeita a área segura do iPhone.

### 6.10 Topo do celular
- Logo pequena + "Cofrinho", seletor de moeda (R$/€/US$, quando houver mais de uma), olhinho e Contas.
- Sem menu hambúrguer: as outras seções ficam no "Mais" da barra de baixo.

### 6.10b Marca no menu lateral
- Gatinho de traço + "Cofrinho" (C maiúsculo), sem subtítulo. O slogan fica só no login.

### 6.11 Login em duas colunas (`TelaDeEntrada`)
- ≥ 1024px: esquerda com logo pequena, slogan em `hero` ("O cofrinho não julga." / "Só mostra." em rosa)
  e um card fictício levemente inclinado (saldo, badge "+5,2% no mês", mini gráfico) com o mascote 3D
  espiando; tudo decorativo (`aria-hidden`). Direita: formulário. Divisória fina vertical entre as colunas.
- < 1024px: só o formulário, centralizado, com o mascote pequeno em cima.
- Título "Que bom te ver de novo". O mesmo molde vale para Criar conta, Confirmar e-mail, Esqueci a senha e
  Nova senha.

## 7. O que muda nos componentes atuais

| Hoje | Depois |
|---|---|
| `PageHeader` | `CabecalhoDaPagina` (ação à direita, versão celular) |
| `OverviewKpis` (4 cards) | `FaixaDeNumeros` |
| `InsightHero` | `ListaDeAvisos` |
| `PatrimonioHero` | `NumeroHeroi` |
| Brilho colorido da saudação (`glow-*`) | sai; no lugar, o fundo mesclado (2.1) |
| `BottomBar` (4 seções) | `BarraDeBaixo` (5 posições com "+" e "Mais") |
| `Select` nativo (2 lugares) | menu do design system (`Menu`) |
| `checkbox` solto (Importar, Extrato, Reserva) | `Switch` para ligar/desligar; `Checkbox` desenhado para seleção em lista |
| `Card` | menos sombra no escuro, padding 24px |
| `Money` | conferir "+"/"−" e cor em todos os usos |

## 8. Tokens

- **Muda**: `--text-hero` 2.6875rem → 3.5rem (altura de linha 1.05).
- **Sai** (no fim do Panorama): `--color-glow-*` e `--color-glass`, se nada mais usar.
- **Novos (fundo mesclado)**: `--color-mescla-rosa`, `--color-mescla-roxo`, `--color-card-topo`, `--color-card-base`,
  `--color-heroi-topo`, `--color-heroi-base`, `--color-heroi-borda`, `--color-heroi-brilho` e as utilidades
  `fundo-mesclado`, `fundo-card` e `card-heroi`.
- **Novos**: `--spacing-barra-de-baixo` (altura da barra do celular, para o conteúdo não ficar embaixo dela).
- Rosa da marca: **continua** `brand-600` no claro e `brand-400` no escuro (ver conflito 4).

## 9. Acessibilidade

Contraste AA (texto 4.5:1, componentes 3:1), foco visível em tudo que é clicável, decoração com
`aria-hidden`, animação desligada com `prefers-reduced-motion`, alvos de toque ≥ 44px, `forced-colors` ok.

## 10. Pontos do mockup que contrariam o combinado

Todos aprovados como abaixo (decisões de 2026-12-22).

| # | No mockup | Como fica |
|---|---|---|
| 1 | Fluxo do mês negativo em verde ("-R$ 6.850,00") | vermelho com "−" |
| 2 | Logo VISA, chip dourado e "aproximação" no cartão | nome do banco cadastrado; sem logos nem chip |
| 3 | Login com e-mail real preenchido | dados fictícios fixos (campos vazios na tela real) |
| 4 | Botão rosa #F03A7A com texto branco | não passa no contraste (3,8:1; texto pede 4,5:1). **Aprovado** ficar como hoje: `brand-600` com branco no claro, `brand-400` com texto escuro no escuro |
| 5 | "Bem-vinda de volta" | "Que bom te ver de novo" |
| 6 | Título "Boa noite, Ana" no Panorama | **Aprovado como no mockup**: exceção só da Visão geral (saudação como título, subtítulo "Veja como o seu dinheiro está se comportando.") |
| 7 | Seletor de moeda só R$/€ no computador e ausente no celular | R$/€/US$ (as que existirem) nos dois |
| 8 | Celular sem as abas do Panorama (Parcelas, Assinaturas, Categorias) | as abas continuam no topo, roláveis (Extrato e Cartões também estão na barra de baixo) |
| 9 | Celular com menu "hambúrguer" e também "Mais" na barra | só o "Mais"; no lugar do hambúrguer, o botão Contas |
| 10 | "Ritmo de gastos" em barras no celular | gráfico de área, igual ao computador |
| 11 | Ícones rosa na faixa de números | `text-muted` (rosa só em ação e destaque) |
| 12 | Texto de 10–11px nos blocos do celular | mínimo `caption` (12px) |
| 13 | "Cofrinho" com C maiúsculo e sem o subtítulo no menu | **Aprovado**: "Cofrinho" com C maiúsculo, sem subtítulo no menu (o slogan fica no login) |
| 14 | Brilho rosado no topo do fundo | **Mudou em 2026-12-23**: fundo mesclado sutil (seção 2.1) |
