<p align="center">
  <img src="docs/marca/gatinho-3d.webp" width="160" height="160" alt="O gatinho do cofrinho, mascote do app">
</p>

# cofrinho

**Suas finanças, sem drama.** Lance um gasto pelo Telegram em segundos e entenda para onde foi o seu dinheiro num app bonito, claro e escuro, no computador e no celular.

![Visão geral do cofrinho no tema escuro, com dados fictícios](docs/screenshots/capa-visao-geral-escuro.webp)

> Todas as imagens usam dados fictícios (a usuária de exemplo "Ana Demo").

## O que é

O cofrinho é um app de finanças pessoais para quem tem dinheiro em **reais e em euros**.
Você registra gastos pelo **bot do Telegram**, importa o extrato do banco (arquivo OFX ou Open Finance pela Pluggy)
e o app mostra saldo, faturas, parcelas, assinaturas e o que mudou no mês. Roda no seu próprio servidor, com Docker.

### Principais recursos

- 📊 **Visão geral**: patrimônio, saldo, fluxo do mês, ritmo de gastos comparado ao mês anterior, calendário de gastos e avisos automáticos ("56% dos gastos num dia só").
- 🧾 **Extrato**: lançamentos por dia, com busca sem acento, filtros, totais, transferências e a opção de ocultar um lançamento das análises.
- 💳 **Cartões**: fatura aberta e fechada, vencimento, limite usado e faturas mês a mês (inclusive as futuras, só com as parcelas).
- 🗓️ **Parcelas**: cada parcela cai no mês certo; mostra quanto falta pagar.
- 🔁 **Assinaturas**: cadastro ou busca automática de cobranças que se repetem; contas fixas (como aluguel) ficam de fora.
- 🏷️ **Categorias** em dois níveis, com ícone e cor.
- 🏦 **Importar**: arquivo **OFX** de qualquer banco ou **Open Finance** pela Pluggy, sem duplicar nada.
- 🤖 **Bot do Telegram**: lançar gastos e parcelados, ver resumo, fatura e assinaturas, e receber avisos diários.
- 🙈 **Esconder valores** com um clique, para abrir o app em público.

## Prints

<table>
  <tr>
    <td><img src="docs/screenshots/extrato.webp" alt="Extrato com lançamentos de dezembro"></td>
    <td><img src="docs/screenshots/cartoes.webp" alt="Cartões com fatura aberta, limite e faturas mês a mês"></td>
  </tr>
  <tr>
    <td align="center">Extrato</td>
    <td align="center">Cartões</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/assinaturas.webp" alt="Assinaturas ativas e próximas cobranças"></td>
    <td><img src="docs/screenshots/configuracoes.webp" alt="Configurações: contas e cartões"></td>
  </tr>
  <tr>
    <td align="center">Assinaturas</td>
    <td align="center">Configurações</td>
  </tr>
</table>

**Tema claro e escuro**

![Visão geral no tema claro e no tema escuro, lado a lado](docs/screenshots/claro-e-escuro.webp)

**No celular**

<p>
  <img src="docs/screenshots/celular-visao-geral.webp" alt="Visão geral no celular, tema escuro" width="240">
  <img src="docs/screenshots/celular-extrato.webp" alt="Extrato no celular" width="240">
  <img src="docs/screenshots/celular-cartoes.webp" alt="Cartões no celular" width="240">
</p>

**Bot**: a página do app lista os comandos, com botão de copiar e um atalho para abrir o bot no Telegram.

![Página do bot com os comandos](docs/screenshots/bot.webp)

## Stack

| Parte | Tecnologia |
|---|---|
| Frontend | TypeScript (strict), React 19, Vite, Tailwind CSS 4, TanStack Query, Recharts |
| Backend | Java 21, Spring Boot 4.2 (Web, Data JPA, Security com JWT) |
| Banco | PostgreSQL 17, migrações com Flyway |
| Infra | Docker e Docker Compose; Traefik com HTTPS (Let's Encrypt) em produção |
| Integrações | Pluggy (Open Finance) e Telegram Bot API |

## Como rodar

### Pré-requisitos

- **Docker** com o Docker Compose.
- Só para desenvolver: JDK 21 e Node 22 (o Maven vem junto, use `./mvnw`).

### Subir tudo

```bash
cp .env.example .env
# no .env, preencha pelo menos: POSTGRES_PASSWORD, JWT_SECRET, ADMIN_EMAIL e ADMIN_PASSWORD
docker compose up -d --build
```

Abra **http://localhost:8081** e entre com o `ADMIN_EMAIL` e o `ADMIN_PASSWORD` que você colocou no `.env`
(o usuário é criado no primeiro boot). Para testar, algo como `demo@cofrinho.local` e uma senha qualquer serve.
O app começa vazio: crie uma conta em **Configurações → Contas e cartões**, importe um extrato ou lance pelo bot.

Para parar: `docker compose down` (os dados ficam no volume; `docker compose down -v` apaga tudo).

### Desenvolvimento (recarrega sozinho)

```bash
docker compose up -d postgres                  # só o banco
cd backend && ./mvnw spring-boot:run           # API em :8080 (lê o ../.env)
cd frontend && npm install && npm run dev      # http://localhost:5173 (repassa /api para :8080)
```

Testes: `cd backend && ./mvnw test` (precisa do Docker, usa um Postgres de verdade) e `cd frontend && npm test`.

### Em produção (VPS)

Aponte um domínio para o servidor, preencha `DOMAIN` e `ACME_EMAIL` no `.env`, descomente
`COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml` e rode `docker compose up -d --build`.
O Traefik pede o certificado HTTPS sozinho. Ficam abertas só as portas 80 e 443; o Postgres não é publicado.

<details>
<summary>Variáveis do <code>.env</code></summary>

| Variável | Para quê |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | banco de dados |
| `POSTGRES_PORT`, `FRONTEND_PORT` | portas locais (só em `127.0.0.1`) |
| `JWT_SECRET`, `JWT_EXPIRATION_MINUTES` | login (o segredo precisa de 32 bytes ou mais) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seu usuário, criado no primeiro boot |
| `TZ` | fuso que define "hoje" e "mês corrente" |
| `CORS_ALLOWED_ORIGINS` | endereços que podem chamar a API |
| `TELEGRAM_*` | bot do Telegram (abaixo) |
| `PLUGGY_*` | Open Finance (abaixo) |
| `DOMAIN`, `ACME_EMAIL`, `COMPOSE_FILE` | produção com HTTPS |

O [`.env.example`](.env.example) explica cada uma e como gerar os segredos.
</details>

<details>
<summary>Problemas comuns</summary>

| Sintoma | Causa provável |
|---|---|
| Backend não sobe: `JWT_SECRET ausente ou curto demais` | `JWT_SECRET` vazio ou com menos de 32 bytes |
| Login responde 401 com a senha certa | `ADMIN_PASSWORD` estava vazio no primeiro boot: preencha e reinicie o backend |
| Login responde 429 | 5 senhas erradas em 15 min: espere ou reinicie o backend |
| Porta 5432 em uso | já existe um Postgres na máquina: use `POSTGRES_PORT=5433` |
| Bot não responde | confira o webhook, o `TELEGRAM_CHAT_ID` e `docker compose logs backend` |
| "Conectar banco" só mostra instruções | `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET` vazios, ou backend não recriado |
| OFX recusado | o banco exportou CSV ou PDF com nome `.ofx`; exporte de novo escolhendo OFX |
</details>

## Bot do Telegram

1. Crie o bot no [@BotFather](https://t.me/BotFather) (`/newbot`).
2. Preencha no `.env`:
   - `TELEGRAM_BOT_TOKEN`: o token que o BotFather mostra;
   - `TELEGRAM_BOT_USERNAME`: o usuário do bot, sem `@` (vira o botão "Abrir no Telegram");
   - `TELEGRAM_WEBHOOK_SECRET`: um segredo aleatório (`openssl rand -hex 32`);
   - `TELEGRAM_CHAT_ID`: o seu chat. Não sabe qual é? Mande qualquer mensagem ao bot e procure `chat_id` em `docker compose logs backend`;
   - `TELEGRAM_WEBHOOK_URL`: em produção é montada a partir do `DOMAIN`; localmente, use a URL de um túnel HTTPS terminando em `/api/integration/telegram-webhook`;
   - `TELEGRAM_AVISOS_CRON` (opcional): horário dos avisos diários (`-` desliga).
3. Recrie o backend: `docker compose up -d backend`. Ele registra o webhook e o menu de comandos sozinho.

O bot só atende o chat cadastrado. Os comandos principais:

| Comando | Exemplo |
|---|---|
| `/gasto <valor> <categoria> [descrição]` | `/gasto 25,90 Mercado feira` |
| `/entrada <valor> <categoria>` | `/entrada 3000 Salário` |
| `/parcelado <total> <N>x <categoria> [descrição]` | `/parcelado 1200 10x Eletrônicos fone` |
| `@conta` em qualquer posição | `/gasto 12 Transporte @Wise` |
| `/desfazer` | apaga o último lançamento feito pelo bot |
| `/resumo [mês]`, `/fatura [@cartão]`, `/assinaturas`, `/contas` | consultas |
| `/add_conta`, `/add_categoria`, `/categorias`, `/sincronizar`, `/help` | configuração |

Valores no formato brasileiro (`25,90`, `1.234,56`). Categorias ignoram maiúsculas e acentos.

## Open Finance (Pluggy)

A [Pluggy](https://pluggy.ai) faz a ponte com os bancos; o cofrinho só tem acesso de **leitura**,
e a senha do banco é digitada na janela da Pluggy, nunca passa pelo app.

1. Crie uma aplicação em [dashboard.pluggy.ai](https://dashboard.pluggy.ai).
2. Preencha no `.env`:
   - `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET`: as credenciais da aplicação;
   - `PLUGGY_INCLUDE_SANDBOX` (opcional): mostra o banco de testes da Pluggy; desligue em produção;
   - `PLUGGY_SYNC_CRON` (opcional): horário da sincronização diária (`-` desliga).
3. Recrie o backend e use **Configurações → Importar e bancos → Conectar banco**.

Sem a Pluggy, dá para importar o extrato em **OFX** na mesma tela: o app sugere a categoria de cada
lançamento e não duplica o que já foi importado ou lançado à mão.

## Arquitetura

```mermaid
flowchart LR
  navegador([Navegador]) -->|HTTPS| traefik[Traefik]
  telegram([Telegram]) -->|webhook| traefik
  traefik -->|"/"| frontend["Frontend<br/>React + nginx"]
  traefik -->|"/api"| backend["Backend<br/>Spring Boot"]
  backend --> postgres[(PostgreSQL)]
  backend -->|lançamentos| pluggy([Pluggy])
  backend -->|respostas e avisos| telegram
```

O backend é a única peça que fala com o banco, com a Pluggy e com o Telegram. O schema muda só
por migrações Flyway (`backend/src/main/resources/db/migration`), aplicadas sozinhas ao subir.

- Senhas com BCrypt, login com JWT e proteção contra força bruta.
- Cada usuário só vê os próprios dados.
- Webhook do Telegram com header secreto e só o chat cadastrado.
- Nenhum segredo no repositório: tudo fica no `.env`, que o git ignora.

Mais detalhes: [docs/api.md](docs/api.md) (API REST) e [docs/modelo-de-dados.md](docs/modelo-de-dados.md) (tabelas e regras).

## Backups

```bash
# backup (agende no cron, por exemplo uma vez por dia)
docker compose exec -T postgres sh -c 'pg_dump --clean --if-exists -U "$POSTGRES_USER" "$POSTGRES_DB"' \
  | gzip > backup-$(date +%F).sql.gz

# restaurar (o --clean apaga e recria as tabelas)
gunzip -c backup-AAAA-MM-DD.sql.gz | docker compose exec -T postgres \
  sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Guarde os backups fora do servidor e faça um antes de cada atualização
(`git pull && docker compose up -d --build`; as migrações rodam sozinhas).

## Créditos

Componentes adaptados do [Uiverse.io](https://uiverse.io) (licença MIT):

- Cartão que vira (cartões de crédito), de [Praashoo7](https://uiverse.io/Praashoo7/black-lizard-62)
- Cartão de gráfico, de [Cobp](https://uiverse.io/Cobp/selfish-hound-50)
- Botão de tema claro e escuro, de [RiccardoRapelli](https://uiverse.io/RiccardoRapelli/jolly-chicken-91)

## Licença

[MIT](LICENSE).
