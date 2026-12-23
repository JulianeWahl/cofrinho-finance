# API REST

Base: `/api`. Corpo e respostas em JSON. Datas `AAAA-MM-DD`, meses `AAAA-MM`.
Valores monetários são números com 2 casas, na moeda da conta.

Erros seguem a RFC 9457 (`application/problem+json`):

```json
{ "status": 422, "title": "Unprocessable Content", "detail": "A categoria \"Mercado\" é de DESPESA, mas a transação é RECEITA." }
```

| Status | Quando |
|---|---|
| 400 | corpo/parâmetro inválido (`errors` traz a mensagem de cada campo) |
| 401 | sem token, token inválido/expirado, ou e-mail/senha errados |
| 404 | recurso inexistente **ou de outro usuário** |
| 409 | nome duplicado, ou apagar categoria/conta ainda em uso |
| 413 | corpo grande demais (JSON acima de 512 KB; confirmação de importação acima de 5 MB) |
| 422 | regra de negócio (tipo × categoria, período inválido, moedas misturadas, conta que não é cartão) |
| 429 | login bloqueado após 5 falhas em 15 min, ou importações demais em 10 min (`Retry-After`) |

## Autenticação

Todas as rotas exigem `Authorization: Bearer <token>`, exceto `POST /api/auth/login`,
`POST /api/integration/telegram-webhook` e `/actuator/health` (este último não é exposto pelo Traefik).

| Método | Rota | Corpo / resposta |
|---|---|---|
| POST | `/api/auth/login` | `{email, senha}` → `{token, tokenType, expiresAt, owner: {id, nome, email}}` |
| GET | `/api/auth/me` | `{id, nome, email, admin, papel, temSenha, google, tourVisto, avatar}` (`papel`: USER ou ADMIN; `avatar`: o gatinho, 1 a 10) |
| PUT | `/api/auth/me/avatar` | `{avatar}` (1 a 10) → o mesmo do `/me`; fora da faixa: 400 com `errors.avatar` |

## Admin

Todo `/api/admin/**` passa pela mesma trava no `SecurityConfig`: o papel é lido no banco a cada
pedido. Sem login: 401. Quem não é ADMIN (ou está desativado): 403. Nenhuma rota daqui devolve
dado financeiro.

As ações que mudam algo pedem **login recente** (nos últimos 15 minutos). Senão respondem
403 com `codigo: "REAUTH"`; a tela pede a senha (ou o Google) em `POST /api/admin/reconfirmar` e
refaz o pedido. Toda ação que muda algo entra no registro.

| Método | Rota | Corpo / resposta |
|---|---|---|
| POST | `/api/admin/reconfirmar` | `{senha}` ou `{credencial}` (Google) → 204; não confere: 422 |
| GET | `/api/admin/metricas?periodo=7D\|1M\|3M\|1A` | `{numeros, porDia, porSemana, funil, retencao, emails}`: só contagens |
| GET | `/api/admin/usuarios` | `[{id, nome, email, avatar, papel, cadastroEm, ultimoAcesso, metodo, google, status}]` (`status`: ATIVO, PENDENTE ou DESATIVADO) |
| POST | `/api/admin/usuarios/{id}/desativar` | 204. Derruba as sessões; os dados ficam. Não vale para si nem para outro admin (422). *Login recente.* |
| POST | `/api/admin/usuarios/{id}/reativar` | 204. *Login recente.* |
| POST | `/api/admin/usuarios/{id}/reenviar-codigo` | 204. Só para quem não confirmou o e-mail. *Login recente.* |
| GET | `/api/admin/cadastro` | `{modo, padrao}` (`padrao`: o `CADASTRO` do .env) |
| PUT | `/api/admin/cadastro` | `{modo}` (ABERTO, CONVITE ou FECHADO). *Login recente.* |
| GET | `/api/admin/convites` | lista dos convites |
| POST | `/api/admin/convites` | `{email?}` → `{id, email, link, expiraEm}`. *Login recente.* |
| DELETE | `/api/admin/convites/{id}` | 204. *Login recente.* |
| GET | `/api/admin/registro` | as últimas 200 ações: `[{id, admin, acao, alvo, detalhe, em}]` |

Definições usadas nas métricas:
- **ativo num dia:** usou o app naquele dia (qualquer pedido com sessão válida);
- **retenção de 7 (30) dias:** teve algum acesso no 7º (30º) dia depois do cadastro, ou depois.

## Contas e categorias

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/accounts` | lista com `saldoAtual` (= saldo inicial + receitas − despesas **até hoje**; lançamentos com data futura, como parcelas a vencer, ainda não contam) e, nos cartões, `limiteDisponivel` |
| GET | `/api/accounts/{id}` | uma conta |
| POST | `/api/accounts` | ver corpo abaixo → 201 |
| GET | `/api/categories?tipo=` | lista plana `{id, nome, tipo, parentId, icone}`; `parentId` nulo = grupo; `tipo` opcional |
| GET | `/api/categories/tree?tipo=` | grupos com `subcategorias[]` |
| POST | `/api/categories` | `{nome, tipo, parentId?, icone?}` → 201. Com `parentId` vira subcategoria e herda o tipo |
| PATCH | `/api/categories/{id}` | `{nome?, icone?}` |
| DELETE | `/api/categories/{id}` | 204; 409 se tiver transações, assinaturas ou subcategorias |

```json
{ "nome": "Ourocard", "moeda": "BRL", "tipo": "CARTAO", "instituicao": "Banco do Brasil",
  "saldoInicial": -350.00, "limite": 2000, "diaFechamento": 20, "diaVencimento": 28 }
```

- `tipo`: `CORRENTE` (padrão), `POUPANCA`, `CARTEIRA` ou `CARTAO`.
- `limite`, `diaFechamento` e `diaVencimento` são obrigatórios no cartão e proibidos nos demais (422).
- No cartão o saldo fica negativo quando há dívida. `limiteDisponivel` desconta tudo o que já foi lançado,
  **inclusive parcelas futuras** (como o banco faz): por isso pode ser menor que `limite + saldoAtual`.

## Transações

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/transactions` | filtros abaixo; paginação `page` (0…), `size` (padrão 50, máx. 500), `sort` (padrão `data,desc`) |
| GET | `/api/transactions/totals` | mesmos filtros → `porMoeda[]: {moeda, quantidade, receitas, despesas, resultado}` |
| GET | `/api/transactions/{id}` | uma transação |
| POST | `/api/transactions` | ver corpo abaixo → 201 |
| PUT | `/api/transactions/{id}` | mesmo corpo do POST |
| PATCH | `/api/transactions/{id}/oculta` | `{oculta: true\|false}` — esconde dos relatórios (continua no saldo) |
| DELETE | `/api/transactions/{id}` | 204 |

Filtros: `accountId` ou `moeda` (todas as contas daquela moeda), `categoryId` (um grupo inclui as subcategorias), `tipo`, `from`, `to`,
`q` (busca na descrição e no nome da categoria, sem diferenciar acentos e maiúsculas — `sao joao`
acha "Padaria São João") e `ocultas` (padrão `false`: transações ocultas não aparecem).

```json
{
  "accountId": 1,
  "categoryId": 1,
  "valor": 25.90,
  "tipo": "DESPESA",
  "descricao": "feira",
  "data": "2026-12-05"
}
```

- `valor` > 0, até 2 casas decimais.
- `tipo` é opcional: se omitido, vem da categoria; se informado, precisa bater com ela.
- `data` é opcional: padrão = hoje no fuso `TZ`.

- Transações que fazem parte de uma **transferência** (`transferId` preenchido) não podem ser
  editadas pelo `PUT` (422); o `DELETE` de uma perna apaga as duas.

Resposta paginada:

```json
{ "content": [ { "id": 7, "accountId": 1, "accountNome": "Nubank", "moeda": "BRL",
                 "categoryId": 1, "categoryNome": "Mercado", "tipo": "DESPESA",
                 "categoryIcone": "🛒", "valor": 25.90, "descricao": "feira", "data": "2026-12-05",
                 "criadoEm": "2026-12-05T15:30:00Z", "oculta": false, "transferId": null,
                 "installmentPlanId": null, "parcelaNumero": null, "totalParcelas": null,
                 "origem": "TELEGRAM" } ],
  "page": 0, "size": 50, "totalElements": 1, "totalPages": 1 }
```

## Transferências

Movimentação entre contas do próprio usuário (pagar a fatura, guardar na poupança, câmbio).
Vira duas transações ligadas pelo mesmo `transferId`: uma DESPESA na origem e uma RECEITA no destino.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/transfers` | ver corpo abaixo → 201 `{id, saida, entrada}` |
| GET | `/api/transfers/{id}` | as duas pernas (`id` é o UUID) |
| PUT | `/api/transfers/{id}` | mesmo corpo do POST |
| DELETE | `/api/transfers/{id}` | apaga as duas pernas → 204 |

```json
{ "deAccountId": 1, "paraAccountId": 2, "valor": 600.00, "valorDestino": 100.00,
  "descricao": "Envio para a Wise", "categoryId": null, "data": "2026-12-05" }
```

- `valorDestino` é obrigatório se as moedas forem diferentes e proibido se forem iguais (422).

## Cartões

Um cartão é uma conta `tipo = CARTAO`. A fatura é identificada pelo **mês do vencimento**;
compras no dia do fechamento já caem na fatura seguinte.

| Rota | Resposta |
|---|---|
| `GET /api/cards` | `[{id, nome, instituicao, moeda, limite, usado, disponivel, percentualUsado, diaFechamento, diaVencimento, saldoAtual, faturaAtual, faturaFechada}]` |
| `GET /api/cards/{id}` | um cartão (422 se a conta não for cartão) |
| `GET /api/cards/{id}/invoice?mes=AAAA-MM` | `{accountId, nome, moeda, fatura, transacoes[]}` (padrão: fatura aberta) |
| `GET /api/cards/{id}/invoices?meses=12&futuras=0` | histórico de faturas até a aberta (máx. 24) e, com `futuras` (máx. 12), as seguintes com as parcelas já programadas |

`usado` é o limite comprometido (dívida + parcelas futuras); `saldoAtual` é o saldo de hoje.

Fatura: `{mes, inicio, fim, fechamento, vencimento, total, quantidade, status, diasAteVencer}`,
com `status` `ABERTA`, `FECHADA` (fechou e não venceu) ou `PASSADA`. Pagamentos de fatura
(transferências) não entram no `total`.

## Parcelamentos

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/installments?status=ATIVO\|FINALIZADO` | `{resumos[], itens[]}` |
| POST | `/api/installments` | `{accountId, categoryId, descricao (até 140), valorTotal, parcelas (2–48), dataCompra?}` → 201 (limites em `docs/limites.md`) |
| DELETE | `/api/installments/{id}` | apaga o plano e todas as parcelas → 204 |

O POST gera uma despesa por mês a partir de `dataCompra`; os centavos que sobram da divisão vão
para a última (100,00 em 3× = 33,33 + 33,33 + 33,34). Item: `{id, descricao, accountId, accountNome,
moeda, dataCompra, valorTotal, totalParcelas, valorParcela, parcelasPagas, valorPago, valorRestante,
proximaParcela, ultimaParcela, status}`. Resumo por moeda: `{moeda, emAndamento, valorTotal,
valorPago, valorRestante, percentualPago, ultimaParcela, parcelasDoMes}`.

## Assinaturas

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/subscriptions` | `{resumos[], itens[]}` |
| POST | `/api/subscriptions` | `{accountId, categoryId, descricao, valor, periodicidade (MENSAL\|ANUAL), proximaCobranca, ativo?}` → 201 |
| PUT | `/api/subscriptions/{id}` | mesmo corpo |
| DELETE | `/api/subscriptions/{id}` | 204 (as cobranças já lançadas ficam) |
| POST | `/api/subscriptions/detect` | procura cobranças mensais repetidas → `{criadas[], vinculadas}` |
| PATCH | `/api/subscriptions/{id}/ignorada` | `{ignorada: true}` = "não é assinatura" (ex.: aluguel): fica inativa, sai dos totais e a detecção não recria; `false` desfaz |

- Toda despesa nova com descrição e valor (±15%) compatíveis com uma assinatura ativa da mesma
  conta é ligada a ela, e `proximaCobranca` avança.
- A detecção pede: ≥ 3 meses, no máximo uma vez por mês, 25–35 dias entre cobranças, valores a
  ±15% da mediana e a última há no máximo 45 dias. Rodar de novo não duplica.
- Resumo por moeda: `{moeda, ativas, gastoMensal, projecaoAnual, mediaPorServico}`
  (assinaturas anuais contam como valor ÷ 12).

## Importação de extrato (OFX)

Duas etapas: a **prévia** lê o arquivo e não grava nada; a **confirmação** grava o que você escolheu.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/imports/ofx/preview?accountId=` | `multipart/form-data` com o campo `arquivo` (.ofx, até 5 MB) → prévia |
| POST | `/api/imports/ofx/confirm` | `{accountId, itens: [{idExterno, data, valor, tipo, descricao, categoryId, oculta?}]}` → `{importadas, jaExistiam, assinaturasLigadas}` |

- Aceita OFX 1.x (SGML, comum nos bancos brasileiros, em windows-1252) e 2.x (XML), de conta ou de cartão.
- Prévia: `{accountId, accountNome, moeda, cartao, arquivo: {banco, conta, moeda, cartao, inicio, fim, saldoBanco, saldoEm},
  avisos[], saldoCofrinho, resumo: {novos, jaImportados, parecidos, entradas, saidas}, itens[]}`.
- Cada item: `{idExterno, data, valor (> 0), tipo, descricao, categoryId, categoryNome, categoryIcone, motivo, status, parecido, oculta}`.
  - `status`: `NOVO`, `JA_IMPORTADO` (mesmo identificador do banco, `FITID`) ou `PARECIDO` (já existe um lançamento
    sem origem externa, de mesmo tipo e valor, até 3 dias de distância — por exemplo, lançado pelo bot; `parecido` diz qual).
  - `motivo` da categoria sugerida: `HISTORICO` (como você classificou descrições parecidas nos últimos 18 meses),
    `PALAVRA_CHAVE` (iFood, Uber, Netflix, farmácias…) ou `PADRAO` ("Outros").
  - `oculta: true` é sugerido para pagamento de fatura (o mesmo dinheiro não conta duas vezes como gasto).
- `saldoCofrinho` (só em contas, não em cartões): saldo do cofrinho na data `arquivo.saldoEm` já com os novos, para comparar com `saldoBanco`.
- `avisos`: moeda do arquivo diferente da conta, extrato de cartão numa conta (ou o contrário), arquivo vazio.
- A confirmação só aceita `idExterno` vindo de OFX (`ofx:…`); importar de novo não duplica (identificador único por conta).
- Lançamentos importados têm `origem = OFX` e passam pela ligação automática com assinaturas.

## Open Finance (Pluggy)

Opcional: precisa de `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET` (aplicação criada em dashboard.pluggy.ai).
O login no banco acontece no widget da Pluggy, no navegador; o cofrinho nunca recebe a senha do banco.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/open-finance` | `{configurado, includeSandbox, conexoes[]}` |
| POST | `/api/open-finance/connect-token` | `{conexaoId?}` → `{accessToken}` (30 min) para abrir o widget; com `conexaoId`, reconecta |
| POST | `/api/open-finance/conexoes` | `{itemId}` (devolvido pelo widget) → conexão com as contas do banco |
| PUT | `/api/open-finance/contas/{id}` | `{accountId}` liga a conta do banco a uma conta do cofrinho; `null` desliga |
| POST | `/api/open-finance/conexoes/{id}/sincronizar` | importa os lançamentos novos das contas ligadas → `{importadas, contas[], avisos[]}` |
| DELETE | `/api/open-finance/conexoes/{id}` | desconecta na Pluggy e apaga a conexão (os lançamentos importados ficam) → 204 |

- Conexão: `{id, itemId, banco, status, erro, ultimaSync, contas: [{id, nome, numero, tipo (BANK|CREDIT), moeda, saldo, accountId, accountNome}]}`.
  `status` é o da Pluggy: `UPDATED`, `UPDATING`, `LOGIN_ERROR`, `OUTDATED`, `WAITING_USER_INPUT`.
- Ligar: cartão do banco só com cartão do cofrinho, conta com conta, mesma moeda; cada conta do cofrinho recebe de uma só.
- Sincronizar: na primeira vez, últimos 90 dias; depois, desde a última sincronização com 10 dias de folga. Lançamentos
  pendentes ficam para a próxima. Entra só o que é `NOVO` (mesma regra da prévia do OFX), com a categoria sugerida;
  o que parece já lançado à mão é pulado. `origem = PLUGGY`.
- Modo de teste (`PLUGGY_INCLUDE_SANDBOX=true`, padrão): o widget mostra o banco **Pluggy Bank** (usuário `user-ok`, senha `password-ok`).

## Analytics

**Transferências e transações ocultas contam no saldo, mas não em entradas, saídas nem categorias.**
Por isso `saldo` pode ser diferente de `saldoAnterior + resultado`.

Todos aceitam `accountId` **ou** `moeda` (opcionais). Sem nenhum dos dois, considera todas as
contas — **só se estiverem na mesma moeda** (senão 422). Com `moeda=BRL`, junta todas as contas em
real. Toda resposta traz `moeda`. "Hoje" e "mês corrente" usam o fuso `TZ`.

| Rota | Parâmetros (padrão) | Resposta |
|---|---|---|
| `GET /api/analytics/summary` | `from`, `to` (mês corrente) | `saldoAnterior`, `totalEntradas`, `totalSaidas`, `resultado`, `saldo` (fim do período) |
| `GET /api/analytics/by-category` | `from`, `to` (mês corrente), `tipo` (`DESPESA`), `nivel` (`CATEGORIA` ou `GRUPO`) | `total`, `categorias[]: {categoryId, nome, icone, total, percentual, subcategorias[]}` do maior para o menor; `subcategorias` só no nível `GRUPO` |
| `GET /api/analytics/daily-balance` | `from`, `to` (últimos 30 dias; máx. 731 dias) | `dias[]: {data, entradas, saidas, saldo}` — um ponto por dia, inclusive sem movimento |
| `GET /api/analytics/monthly` | `from`, `to` em `AAAA-MM` (últimos 12 meses; máx. 120) | `meses[]: {mes, entradas, saidas, resultado}` — inclusive meses vazios |
| `GET /api/analytics/spending-pace` | `mes` (corrente) | gasto acumulado dia a dia × mês anterior: `diaReferencia, totalAtual, totalAnteriorAteDia, totalAnterior, diferenca, variacaoPercentual, dias[]: {dia, atual, anterior}` |
| `GET /api/analytics/heatmap` | `from`, `to` (mês corrente) | `total, mediaDiaria, maiorGasto, diasDaSemana[7]: {diaSemana (1 = seg), nome, total, quantidade, percentual}, dias[]: {data, total, quantidade}` |
| `GET /api/analytics/category-comparison` | `mes` (corrente; só até hoje), `tipo` (`DESPESA`), `nivel` (`CATEGORIA`), `limit` (5) | `total, totalAnterior, categorias[]: {categoryId, nome, icone, atual, anterior, diferenca, variacaoPercentual}` |

## Insights

`GET /api/insights?accountId=&moeda=&mes=` (padrão: mês corrente) — observações geradas **por
regras** (sem IA), na voz do cofrinho. Mesmo escopo das análises.

```json
{ "moeda": "BRL", "mes": "2026-12",
  "destaque": { "codigo": "FATURA_VENCENDO", "tom": "ALERTA", "emoji": "💳",
                "titulo": "Fatura do Nubank vence em 2 dias",
                "mensagem": "R$ 1.234,56 para pagar até 08/12. Pagou? Registre como transferência para o cartão.",
                "prioridade": 95 },
  "insights": [ ... ] }
```

- `tom`: `POSITIVO`, `ALERTA`, `NEUTRO` ou `DICA`. A lista vem da maior para a menor `prioridade`;
  `destaque` é o primeiro (ou um "Tudo tranquilo" quando não há nada a dizer).
- Regras (`codigo`): `CATEGORIA_EM_ALTA`, `CATEGORIA_NOVA`, `CATEGORIA_EM_QUEDA` (só no fim do mês),
  `RITMO_ABAIXO`/`RITMO_ACIMA`, `SOBROU`/`NO_VERMELHO`, `DIA_MAIS_PESADO`, `DIA_DA_SEMANA`,
  `SEM_MOVIMENTO` e, só no mês corrente, `FATURA_VENCENDO` (≤ 5 dias), `LIMITE_ALTO` (≥ 80%),
  `ASSINATURAS`, `ASSINATURA_HOJE` e `PARCELAS_TERMINANDO`.
- Quando uma regra tem mais de uma frase possível, a escolha é fixa durante o mês e muda no seguinte.

## Webhook do Telegram

`POST /api/integration/telegram-webhook` — chamado pelo Telegram, não pelo frontend.
Exige o header `X-Telegram-Bot-Api-Secret-Token` igual a `TELEGRAM_WEBHOOK_SECRET` (senão 401)
e só processa mensagens do `telegram_chat_id` do usuário. A resposta já é a mensagem de volta
(`{"method": "sendMessage", "chat_id": ..., "text": ...}`).

Os comandos aceitos estão no [README](../README.md#bot-do-telegram). Além das respostas, o backend
envia por conta própria os **avisos diários** (`sendMessage` da Bot API, no horário de
`TELEGRAM_AVISOS_CRON`), só quando `TELEGRAM_BOT_TOKEN` está definido e há algo a avisar.
