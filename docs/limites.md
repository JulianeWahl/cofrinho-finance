# Limites de entrada (21e)

Todo dado que entra no Cofrinho passa pelas mesmas regras em quatro lugares:

| Camada | Onde | O que faz |
|---|---|---|
| Tela | `frontend/src/lib/limites.ts` | `maxLength`, `inputMode`, `min`/`max` nas datas e a mensagem **ao lado do campo, antes de enviar** |
| API | `backend/.../common/validacao/Limites.java` + Bean Validation nos DTOs | 400 com `"errors": { campo: mensagem }`; a tela mostra cada mensagem ao lado do seu campo |
| Bot | `CommandParser.parseAmount`, `BotService` | as mesmas regras e as mesmas mensagens da tela |
| Banco | `V15__limites.sql` | CHECKs que valem para linhas novas (ver "Dados antigos") |

As mensagens são iguais nas quatro camadas (ex.: "O valor máximo é 999.999.999,99.").

## Regras

| Campo | Antes | Agora | Observação |
|---|---|---|---|
| E-mail | 255, `@Email` | **até 254**, sem espaços, minúsculo | o servidor já guardava em minúsculas; o login aceita até 255 para ninguém ficar de fora |
| Senha | 8 a 72 bytes | **8 a 64 caracteres** (e no máximo 72 bytes) | só para senha nova ou trocada. Quem já tem uma mais longa continua entrando |
| Código do e-mail | até 20 | **6 números** | |
| Nomes: conta, cartão, categoria, pote, perfil | conta/categoria/pote 60, perfil 100 | **1 a 60** | nome vindo do Google ou do `ADMIN_NAME` é cortado em 60 |
| Banco (instituição) | 60 | 60 | |
| Avatar (gatinho) | não existia | **1 a 10** | tela: grade de 10 opções; servidor: 400 fora da faixa; banco: `CHECK` |
| Descrição (lançamento, parcelamento, assinatura, transferência) | 255 | **até 140** | o bot corta em 140 com "…" |
| Descrição de movimento de pote | 120 | 120 | já cabia |
| Nome de investimento | 120 | 120 | fora do pedido; ficou como estava |
| Valor | `Digits(13,2)` (até 9.999.999.999.999,99) | **positivo, 2 casas, até 999.999.999,99** | saldo inicial aceita negativo; limite do cartão e valor de investimento aceitam zero |
| Data de lançamento, compra, cobrança, transferência, movimento de pote | livre | **de 2000 até um ano à frente** | a data do vencimento de investimento e o prazo de pote não entram nessa regra |
| Dia de fechamento e vencimento | 1 a 31 | 1 a 31 | agora com mensagem ao lado do campo |
| Parcelas | 2 a 120 | **2 a 48** | só parcelamentos novos; os antigos acima de 48x continuam valendo |
| Arquivo OFX | 5 MB, conteúdo com `<OFX>` | **até 5 MB, só `.ofx`, conteúdo conferido** | a tela confere extensão e tamanho antes de subir; o servidor confere de novo, e um PNG renomeado para `.ofx` é recusado pelo conteúdo |

## Importação: descrição exibida e descrição original

- A descrição que aparece nas telas tem **até 140 caracteres**, com "…" no fim quando foi cortada.
- O texto inteiro que o banco mandou (até **500**) fica guardado em `transactions.descricao_original`
  e **não é exibido**. Vale para OFX e Open Finance (Pluggy).
- **Duplicados:** o identificador de cada lançamento é o FITID do banco; sem FITID, é um hash da data,
  do valor e da **descrição inteira** (nunca da cortada). Reimportar o mesmo extrato não duplica.
- Descrições antigas ficam como estão.
- Caso raro: lançamentos importados **antes** do 21e, **sem FITID**, com descrição **acima de 255**
  caracteres tinham o hash calculado sobre o texto cortado em 255. Se o mesmo arquivo for importado de
  novo, esses aparecem como novos (a prévia mostra e dá para desmarcar).

## Proteções

- **Um limpador de texto só** (`TextoLimpo`): todo texto que chega em JSON passa por ele
  (`TextoLimpoConfig`), além do texto do OFX e da Pluggy. Tira espaços das pontas, troca quebras de linha e
  tabulações por espaço e remove caracteres de controle e marcas de direção de texto (usadas para disfarçar
  nomes). Não mexe em acentos, emojis nem em `<` e `>`. **Senhas não passam por ele.**
- **Texto sempre como texto:** a tela nunca monta HTML a partir de dado. A guarda do design system
  (`src/test/guarda.test.ts`) falha se aparecer `dangerouslySetInnerHTML`, `innerHTML =`,
  `insertAdjacentHTML` ou `document.write`. Um `<script>` digitado aparece escrito.
- **Tamanho do corpo:** JSON comum até **512 KB** e confirmação de importação até **5 MB**
  (`LimiteDoCorpo`, `app.corpo-json` no `application.yml`); upload (multipart) até 6 MB. Acima: 413.
  O nginx repete os limites (`/api/` 512k, `/api/imports/` 6m).
- **Limites de uso:** 30 prévias ou confirmações de importação a cada 10 minutos por usuário (429 com
  `Retry-After`); 20 mensagens por minuto por conversa do bot (o bot responde pedindo para esperar).
  Em memória, como o limitador de login.

## Dados antigos

Os CHECKs do `V15` têm a forma `id <= <maior id no dia da migração> OR (regra)`: tudo o que já existia
continua válido **e editável** (por exemplo, esconder um lançamento antigo de descrição longa, ou um
parcelamento antigo em 60x). Linhas novas seguem as regras. As colunas não mudaram de tamanho.

| Tabela | Regra nova no banco |
|---|---|
| `transactions` | descrição ≤ 140, valor ≤ 999.999.999,99, data ≥ 2000-01-01 |
| `installment_plan` | descrição ≤ 140, total ≤ 999.999.999,99, parcelas ≤ 48 |
| `recurring_payment` | descrição ≤ 140, valor ≤ 999.999.999,99 |
| `account` | saldo inicial e limite até 999.999.999,99 (para mais ou para menos) |
| `owner` | nome ≤ 60, e-mail ≤ 254 |
| `pote`, `pote_movimento`, `investimento` | valores até 999.999.999,99 |

O "até um ano à frente" não vai para o banco (depende do dia de hoje, e as parcelas geradas de um
parcelamento em 48x caem até 4 anos à frente): fica na tela, na API e no bot.
