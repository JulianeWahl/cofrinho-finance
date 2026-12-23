# Privacidade

O Cofrinho é um app de finanças pessoais que cada pessoa (ou família) roda no próprio servidor.
Este texto explica o que fica guardado, o que quem administra o servidor consegue ver e o que
não é medido. Ele vale para o código deste repositório; quem instala é responsável pela própria
instalação.

A mesma explicação aparece no app, na página pública `/#/privacidade`, com link na tela de login
e na de cadastro.

## O que fica guardado

**Para a sua conta funcionar:**
- nome, e-mail e o gatinho do avatar;
- a senha, só como hash (bcrypt): ninguém consegue ler a senha;
- se você entra pelo Google, o identificador da conta Google (o `sub`), não a sua senha do Google;
- se você liga o bot, o número do chat do Telegram;
- as sessões abertas (o aparelho, quando foi aberta e o último uso), para você poder sair de tudo.

**O que você mesmo lança:** contas, cartões, lançamentos, categorias, parcelas, assinaturas,
potes, investimentos e o que vier de um OFX (ou do Open Finance, numa instalação que o ligue). Isso é só seu: toda consulta
filtra pelo usuário logado, e um teste automático prova que uma pessoa não vê nem altera nada de
outra.

## De onde vêm os lançamentos

No site público, os lançamentos entram só de três jeitos: à mão, pelo bot do Telegram ou pelo
extrato do banco em arquivo OFX. Ninguém pede a senha do seu banco.

A conexão automática com bancos (Open Finance, pela Pluggy) ainda está em desenvolvimento e fica
desligada no site público. Ela só existe numa instalação própria que tenha as chaves da Pluggy.

## O que é medido (para o painel do Admin)

Só o mínimo para saber se o app está sendo usado, sempre mostrado como números somados:
- **dias de uso:** "esta pessoa usou o app neste dia", sem hora, sem o que foi feito;
- **logins:** a data e a hora de cada entrada;
- **primeiros passos:** a data em que a pessoa se cadastrou (com e-mail ou Google), confirmou o
  e-mail, criou a 1ª conta, fez o 1º lançamento, importou o 1º OFX, conectou um banco e ligou o
  bot. Cada um é anotado uma vez só;
- **e-mails enviados:** quantos saíram por dia, para não passar do limite do provedor.

## O que não é medido

- O endereço IP não é guardado em nenhuma tabela. Os limites contra tentativas de senha usam o
  IP só na memória, por 15 minutos.
- Não há rastreador, cookie de propaganda nem serviço de analytics de terceiros.
- Nenhum valor, descrição, conta ou categoria entra nas métricas.

## O que quem administra vê

A pessoa com o papel de admin vê, na área de Admin:
- os números somados acima (gráficos, funil e retenção);
- a lista de pessoas com nome, e-mail, gatinho, data do cadastro, último dia de uso, se entrou
  com e-mail ou Google e se a conta está ativa;
- os convites e o modo de cadastro.

O admin **não vê** saldo, lançamento, conta, categoria ou qualquer dado financeiro de outra
pessoa, e não existe "entrar como" outra pessoa. As rotas de admin nunca devolvem dado
financeiro, e um teste automático confere isso.

O admin pode desativar uma conta: a pessoa sai de todos os aparelhos e não entra mais, mas os
dados ficam guardados e voltam se a conta for reativada. Toda ação do admin fica num registro
(quem, o quê e quando) que ninguém apaga pelo app. Para mexer no Admin depois de 15 minutos do
login, é preciso confirmar a senha (ou o Google) de novo.

## Com quem os dados são trocados

Só quando você usa o recurso:
- **Google:** confere a sua identidade quando você entra pelo Google;
- **o provedor de e-mail** configurado no servidor (por exemplo, o Brevo): recebe o seu e-mail
  para entregar os códigos de confirmação e de senha;
- **Pluggy:** só numa instalação própria com a conexão com bancos ligada, se você conectar um banco
  pelo Open Finance (no site público ela não existe);
- **Telegram:** as mensagens que você troca com o bot.

As cotações (Banco Central e Banco Central Europeu) são buscadas sem nenhum dado seu.

## Apagar a conta

Ainda não há um botão de apagar a conta no app (está nos próximos passos): peça a quem administra o servidor. Os dias de
uso e os primeiros passos medidos para o painel são apagados junto com a pessoa (em cascata, no
banco). No registro do admin, uma ação sobre a conta apagada continua mostrando o e-mail que
estava nela.
