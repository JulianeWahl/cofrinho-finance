<p align="center">
  <img src="docs/marca/gatinho-3d.webp" width="160" height="160" alt="O gatinho do Cofrinho, mascote do app">
</p>

<h1 align="center">Cofrinho</h1>

<p align="center"><strong>O cofrinho não julga. Só mostra.</strong><br>
Finanças pessoais em reais, euros e dólares, com lançamento pelo Telegram.</p>

<p align="center">
  <a href="https://cofrinho-finance.vercel.app"><img src="https://img.shields.io/badge/Teste_agora-cofrinho--finance.vercel.app-db2777?style=for-the-badge" alt="Teste agora no site público do Cofrinho"></a><br>
  <strong>Teste agora: <a href="https://cofrinho-finance.vercel.app">https://cofrinho-finance.vercel.app</a></strong>
</p>

![Visão geral do Cofrinho no tema claro, com dados fictícios](docs/screenshots/visao-geral-claro.webp)

> Todas as imagens usam dados fictícios (a usuária de exemplo "Ana Demo").

## O problema

Quem tem dinheiro em mais de uma moeda acaba com planilhas que somam real com euro, gastos
anotados só no fim do mês e extratos importados duas vezes. O Cofrinho resolve isso assim:

- o gasto é lançado na hora, por mensagem no Telegram;
- o extrato do banco entra sem duplicar;
- cada moeda fica no seu lugar;
- dá para ver para onde o dinheiro foi, sem precisar de uma planilha.

<p align="center"><img src="docs/screenshots/demo-app.gif" width="720" alt="O Panorama com o Patrimônio e os avisos, depois as páginas Patrimônio e Potes, com os dados de demonstração da Ana Demo"></p>

<!--
  GIF do bot (um gasto lançado pelo Telegram aparecendo no Panorama): vem depois da instalação real,
  em docs/screenshots/demo-bot.gif.
-->

## O que ele faz

- **Panorama:** patrimônio, saldo, fluxo do mês, ritmo de gastos contra o mês anterior, calendário de gastos e avisos ("Compras subiu 60%").
- **Extrato:** busca sem acento, filtros e totais; dá para ocultar um lançamento das análises.
- **Cartões:**
  - fatura aberta e fechada, com o limite usado;
  - as faturas futuras, com as parcelas que ainda vão cair.
- **Parcelas e assinaturas:**
  - cada parcela cai no mês certo, e a tela mostra quanto ainda falta pagar;
  - as cobranças que se repetem podem ser encontradas no próprio extrato.
- **Patrimônio:**
  - investimentos e reserva de emergência com meta;
  - evolução de 12 meses e rendimento contra o CDI e o IPCA.
- **Potes:** dinheiro separado por objetivo, com prazo e quanto guardar por mês.
- **Importar:** arquivo OFX de qualquer banco, sem duplicar. A conta nasce do próprio arquivo, já na moeda certa.
  - A conexão automática com bancos (Open Finance pela [Pluggy](https://pluggy.ai)) está em desenvolvimento. Ela só funciona numa instalação própria com as chaves da Pluggy.
  - No site público, os lançamentos entram só à mão, pelo bot ou por extrato OFX.
- **Bot do Telegram:**
  - lança gastos, entradas e compras parceladas;
  - consulta resumo, fatura, potes e patrimônio;
  - manda avisos diários.
- **Várias pessoas no mesmo servidor:**
  - cadastro aberto, só por convite ou fechado;
  - login com senha ou Google;
  - um avatar de gatinho para cada pessoa;
  - área de Admin com métricas de uso, usuários, convites e registro das ações.
- **Esconder valores** com um clique, para abrir o app em público.

## Prints

**Claro e escuro, no computador**

<table>
  <tr>
    <td><img src="docs/screenshots/visao-geral-escuro.webp" alt="Visão geral no tema escuro"></td>
    <td><img src="docs/screenshots/extrato.webp" alt="Extrato com busca, filtros e totais"></td>
  </tr>
  <tr><td align="center">Visão geral (escuro)</td><td align="center">Extrato</td></tr>
  <tr>
    <td><img src="docs/screenshots/patrimonio.webp" alt="Patrimônio com evolução de 12 meses e reserva de emergência"></td>
    <td><img src="docs/screenshots/potes.webp" alt="Potes com metas e prazos"></td>
  </tr>
  <tr><td align="center">Patrimônio</td><td align="center">Potes</td></tr>
  <tr>
    <td><img src="docs/screenshots/cartoes.webp" alt="Cartões com fatura e limite"></td>
    <td><img src="docs/screenshots/parcelas-escuro.webp" alt="Parcelas no tema escuro"></td>
  </tr>
  <tr><td align="center">Cartões</td><td align="center">Parcelas (escuro)</td></tr>
  <tr>
    <td><img src="docs/screenshots/bot.webp" alt="Página do bot com os comandos"></td>
    <td><img src="docs/screenshots/login.webp" alt="Tela de entrada, com senha ou Google"></td>
  </tr>
  <tr><td align="center">Bot</td><td align="center">Entrar</td></tr>
</table>

**No celular**

<p>
  <img src="docs/screenshots/celular-visao-geral-claro.webp" alt="Visão geral no celular, tema claro" width="240">
  <img src="docs/screenshots/celular-extrato-escuro.webp" alt="Extrato no celular, tema escuro" width="240">
  <img src="docs/screenshots/celular-potes-escuro.webp" alt="Potes no celular, tema escuro" width="240">
</p>

## Stack

| Parte | Tecnologia |
|---|---|
| Frontend | TypeScript (strict), React 19, Vite, Tailwind CSS 4, TanStack Query, Recharts |
| Backend | Java 21, Spring Boot 4 (Web, Data JPA, Security com JWT), Flyway |
| Banco | PostgreSQL 17 |
| Testes | JUnit com Testcontainers (Postgres de verdade); Vitest, Testing Library e axe (acessibilidade) |
| Infra | Docker Compose; Traefik com HTTPS (Let's Encrypt) em produção |
| Integrações | Telegram Bot API, Pluggy (Open Finance), Google Identity, Banco Central (PTAX, CDI, IPCA) |

## Decisões técnicas

**Moedas separadas, nunca somadas por engano.**
- Cada conta tem a sua moeda (BRL, EUR ou USD).
- A tela mostra uma moeda por vez, nas abas R$, € e US$.
- Os totais são sempre por moeda: real nunca é somado com euro sem você pedir.
- A conversão é opcional e só para exibição. Ela usa uma única cotação do dia, a PTAX do Banco Central, e diz a fonte e a data. Os lançamentos continuam na moeda original.

**Importar sem duplicar.**
- Cada lançamento importado guarda o identificador do banco: o FITID do OFX ou o id da Pluggy.
- Quando o banco não manda FITID, vale um hash da data, do valor e da descrição inteira.
- Reimportar o mesmo extrato não cria nada novo.
- Um lançamento que parece já ter sido lançado à mão (mesmo valor, data próxima) fica de fora da importação.

**Várias pessoas, dados isolados.**
- Todas as tabelas têm dono (`owner_id`), com chaves compostas que impedem o banco de misturar dados de duas pessoas.
- Toda rota filtra pelo usuário logado, e dado de outra pessoa responde 404.
- Um teste de isolamento prova que uma pessoa não vê, não altera e não usa nada da outra.
- **Sessões:**
  - o token carrega um id de sessão, que pode ser revogado;
  - sair ou trocar a senha derruba o acesso na hora.
- **Códigos e convites:**
  - os códigos por e-mail e os links de convite ficam guardados só como hash;
  - os códigos valem uma vez, por tempo limitado.

**Admin sem acesso ao dinheiro de ninguém.**
- Papel USER ou ADMIN no banco, sem e-mail fixo no código.
- Todo `/api/admin/**` é barrado no backend para quem não é admin (403), com o papel lido no banco a cada pedido.
- Ações sensíveis pedem a senha de novo depois de 15 minutos do login, e cada uma fica num registro.
- As métricas são só contagens; um teste confere que nenhuma rota de admin devolve dado financeiro.

**Login com Google.**
- A tela recebe a credencial do Google Identity, e o backend confere a assinatura (chaves públicas do Google), o emissor, o destinatário (o `GOOGLE_CLIENT_ID`), a validade e se o e-mail é verificado pelo Google.
- A conta é ligada pelo `sub` do Google, que não muda mesmo se o e-mail mudar.
- O modo de cadastro (aberto, por convite ou fechado) vale também para quem entra pelo Google.

**Validação em 3 camadas.**
- Os mesmos limites valem na tela, no servidor e no banco. Exemplos: e-mail até 254, senha de 8 a 64, nomes até 60, descrição até 140, valor até 999.999.999,99, parcelas de 2 a 48, OFX até 5 MB.
- Na tela: o campo não deixa passar do limite e mostra um contador perto dele.
- No servidor: recusa com uma mensagem clara, limpa espaços e caracteres invisíveis e limita o tamanho das requisições.
- No banco: travas `CHECK` só para linhas novas, para não quebrar dados antigos.
- Detalhes em [docs/limites.md](docs/limites.md).

**Design system com regras que os testes conferem.**
- Cores, tamanhos de texto e espaçamentos são tokens (`src/index.css`), com tema claro e escuro.
- Um teste de guarda reprova cor solta, classe arbitrária do Tailwind, tamanho de texto fora da escala e HTML cru.
- As telas passam pelo axe (acessibilidade).
- Gráficos têm "ver como tabela".
- Padrão em [docs/design-padrao.md](docs/design-padrao.md).

## Privacidade

- O que fica guardado: nome, e-mail, a senha só como hash e o que você lança.
- O que é medido para o painel do Admin: os dias de uso (sem hora), os logins, a data dos primeiros passos e quantos e-mails saem por dia. Sempre mostrado como números somados.
- O que não é medido: o IP não é guardado, não há rastreador nem analytics de terceiros, e nenhum valor entra nas métricas.
- Quem administra não vê saldo, lançamento, conta ou categoria de ninguém, e não existe "entrar como" outra pessoa.
- Texto completo em [docs/privacidade.md](docs/privacidade.md), também aberto no app em `/#/privacidade`.

## Como rodar

### Pré-requisitos

- **Docker** com Docker Compose.
- Só para desenvolver: JDK 21 e Node 22 (o Maven vem junto: `./mvnw`).

### Subir tudo

```bash
cp .env.example .env
# no .env, preencha pelo menos: POSTGRES_PASSWORD, JWT_SECRET, ADMIN_EMAIL e ADMIN_PASSWORD
docker compose up -d --build
```

Abra **http://localhost:8081** e entre com o `ADMIN_EMAIL` e o `ADMIN_PASSWORD` do `.env`. Esse primeiro usuário é criado no primeiro boot.
O app começa vazio: crie uma conta em **Configurações → Contas e cartões**, importe um extrato ou lance pelo bot.

A Pluggy (conexão automática com bancos) é **opcional** e fica de fora deste passo. Sem ela, os extratos entram por OFX, como no site público.

Para parar: `docker compose down`. Os dados ficam no volume; `docker compose down -v` apaga tudo.

### Desenvolvimento

```bash
docker compose up -d postgres                  # só o banco
cd backend && ./mvnw spring-boot:run           # API em :8080 (lê o ../.env)
cd frontend && npm install && npm run dev      # http://localhost:5173 (repassa /api para :8080)
```

Testes: `cd backend && ./mvnw test` (precisa do Docker) e `cd frontend && npm test`.

### Em produção (VPS)

1. Aponte um domínio para o servidor.
2. No `.env`, preencha `DOMAIN` e `ACME_EMAIL` e descomente `COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml`.
3. Rode `docker compose up -d --build`.

O Traefik pede o certificado HTTPS sozinho. Só as portas 80 e 443 ficam abertas; o Postgres não é publicado.

<details>
<summary>Variáveis do <code>.env</code></summary>

| Variável | Para quê |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | banco de dados |
| `JWT_SECRET`, `JWT_EXPIRATION_MINUTES` | login (o segredo precisa de 32 bytes ou mais) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | o primeiro usuário (papel ADMIN), criado no primeiro boot |
| `CADASTRO` | quem pode criar conta: `ABERTO`, `CONVITE` ou `FECHADO` (só o padrão inicial: depois vale o que for escolhido no Admin) |
| `GOOGLE_CLIENT_ID` | entrar com Google (vazio: o botão não aparece) |
| `APP_URL` | endereço do app, usado nos links de convite |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | e-mails com os códigos (vazio: o código vai para o log, em desenvolvimento) |
| `TRUSTED_PROXIES` | proxies cujo `X-Forwarded-For` vale para os limites por IP |
| `TZ` | fuso que define "hoje" e "mês corrente" |
| `CORS_ALLOWED_ORIGINS`, `FRONTEND_PORT` | endereços e porta do frontend |
| `TELEGRAM_*` | bot do Telegram (abaixo) |
| `PLUGGY_*` | **opcional**: Open Finance, só numa instalação própria (abaixo) |
| `DOMAIN`, `ACME_EMAIL`, `COMPOSE_FILE` | produção com HTTPS |

O [`.env.example`](.env.example) explica cada uma e como gerar os segredos.
</details>

<details>
<summary>Bot do Telegram</summary>

1. Crie o bot no [@BotFather](https://t.me/BotFather) (`/newbot`).
2. No `.env`, preencha:
   - `TELEGRAM_BOT_TOKEN`;
   - `TELEGRAM_BOT_USERNAME` (sem `@`);
   - `TELEGRAM_WEBHOOK_SECRET` (`openssl rand -hex 32`);
   - `TELEGRAM_WEBHOOK_URL`: em produção é montada a partir do `DOMAIN`; localmente, use um túnel HTTPS terminando em `/api/integration/telegram-webhook`.
3. Recrie o backend: `docker compose up -d backend`. Ele registra o webhook e o menu de comandos sozinho.
4. Cada pessoa liga o próprio chat em **Bot → Vincular ao Telegram**, com um código de 6 dígitos. Um chat sem vínculo não vê nenhum dado.

| Comando | Exemplo |
|---|---|
| `/gasto <valor> <categoria> [descrição]` | `/gasto 25,90 Mercado feira` |
| `/entrada <valor> <categoria>` | `/entrada 3000 Salário` |
| `/parcelado <total> <N>x <categoria> [descrição]` | `/parcelado 1200 10x Eletrônicos fone` |
| `@conta` em qualquer posição | `/gasto 12 Transporte @Wise` |
| `/pote <nome> <valor>` | `/pote viagem 200` (valor negativo retira) |
| `/desfazer` | apaga o último lançamento ou aporte feito pelo bot |
| `/resumo`, `/fatura`, `/assinaturas`, `/contas`, `/potes`, `/patrimonio` | consultas |
| `/add_conta`, `/add_categoria`, `/categorias`, `/sincronizar`, `/help` | configuração |

Valores no formato brasileiro (`25,90`, `1.234,56`). As categorias ignoram maiúsculas e acentos.
</details>

<details>
<summary>Open Finance (Pluggy), opcional</summary>

**Opcional, só para quem roda a própria instalação.** No site público, a conexão automática com bancos está em desenvolvimento e fica desligada. Lá os extratos entram por OFX.

A Pluggy faz a ponte com os bancos. O Cofrinho só tem acesso de **leitura**, e a senha do banco é digitada na janela da Pluggy, nunca passa pelo app.

1. Crie uma aplicação em [dashboard.pluggy.ai](https://dashboard.pluggy.ai).
2. No `.env`, preencha:
   - `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET`;
   - `PLUGGY_INCLUDE_SANDBOX` (opcional);
   - `PLUGGY_SYNC_CRON` (opcional).
3. Recrie o backend e use **Configurações → Importar e bancos → Conectar banco**.

Sem a Pluggy, o app esconde tudo o que é de banco conectado e mostra só a importação de OFX. É assim no site público, onde a conexão com bancos fica desligada para todos.
</details>

<details>
<summary>Backups</summary>

```bash
# backup (agende no cron, por exemplo uma vez por dia)
docker compose exec -T postgres sh -c 'pg_dump --clean --if-exists -U "$POSTGRES_USER" "$POSTGRES_DB"' \
  | gzip > backup-$(date +%F).sql.gz

# restaurar (o --clean apaga e recria as tabelas)
gunzip -c backup-AAAA-MM-DD.sql.gz | docker compose exec -T postgres \
  sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Guarde os backups fora do servidor e faça um antes de cada atualização (`git pull && docker compose up -d --build`). As migrações rodam sozinhas.
</details>

## Arquitetura

```mermaid
flowchart LR
  navegador([Navegador]) -->|HTTPS| traefik[Traefik]
  telegram([Telegram]) -->|webhook| traefik
  traefik -->|"/"| frontend["Frontend<br/>React + nginx"]
  traefik -->|"/api"| backend["Backend<br/>Spring Boot"]
  backend --> postgres[(PostgreSQL)]
  backend --> pluggy([Pluggy])
  backend --> bcb([Banco Central])
  backend -->|respostas e avisos| telegram
```

O backend é a única peça que fala com o banco de dados e com os serviços de fora. O schema só muda por migrações Flyway (`backend/src/main/resources/db/migration`).
Mais detalhes em [docs/api.md](docs/api.md) e [docs/modelo-de-dados.md](docs/modelo-de-dados.md).

## Próximos passos

- **Apagar a própria conta:** a pessoa apaga a conta e todos os dados dela, com confirmação. Até lá, quem administra o servidor faz isso por ela.

## Créditos

- Mascote, avatares e ilustrações 3D das categorias: feitos para o Cofrinho.
- Componentes adaptados do [Uiverse.io](https://uiverse.io) (licença MIT):
  - cartão que vira, de [Praashoo7](https://uiverse.io/Praashoo7/black-lizard-62);
  - cartão de gráfico, de [Cobp](https://uiverse.io/Cobp/selfish-hound-50).
- Cotações, CDI e IPCA: dados abertos do [Banco Central do Brasil](https://dadosabertos.bcb.gov.br).

## Licença

[MIT](LICENSE). Feito por Juliane Wahl.
