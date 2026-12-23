import type { ReactNode } from 'react'

import { Logo } from '../components/Logo'

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-title">{titulo}</h2>
      <div className="space-y-2 text-body text-text-muted">{children}</div>
    </section>
  )
}

function Lista({ itens }: { itens: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {itens.map((i, n) => (
        <li key={n}>{i}</li>
      ))}
    </ul>
  )
}

/**
 * Política de privacidade, aberta para quem ainda não entrou (#/privacidade).
 * O texto completo está em docs/privacidade.md; aqui vai o mesmo conteúdo, resumido.
 */
export function PrivacidadePage({ autenticado }: { autenticado: boolean }) {
  return (
    <main className="mx-auto max-w-2xl space-y-8 px-5 py-10">
      <a href="#/" className="inline-block rounded-control" aria-label="Cofrinho, voltar">
        <Logo />
      </a>
      <header className="space-y-2">
        <h1 className="text-h1">Privacidade</h1>
        <p className="text-body text-text-muted">
          O que fica guardado, o que quem administra este cofrinho consegue ver e o que não é medido.
        </p>
      </header>

      <Secao titulo="O que fica guardado">
        <Lista
          itens={[
            'Nome, e-mail e o gatinho do avatar.',
            'A senha, só como hash. Ninguém consegue ler a sua senha.',
            'Se você entra pelo Google, o identificador da conta Google, nunca a senha do Google.',
            'Se você liga o bot, o número do chat do Telegram.',
            'As sessões abertas (aparelho e último uso), para você poder sair de tudo.',
            'O que você lança, como contas, cartões, lançamentos, potes e investimentos. Isso é só seu.',
          ]}
        />
      </Secao>

      <Secao titulo="De onde vêm os lançamentos">
        <p>
          No site público, os lançamentos entram só de três jeitos. À mão, pelo bot do Telegram ou pelo extrato do banco em
          arquivo OFX. Ninguém pede a senha do seu banco.
        </p>
        <p>
          A conexão automática com bancos (Open Finance, pela Pluggy) ainda está em desenvolvimento e fica desligada no site
          público. Ela só existe numa instalação própria que tenha as chaves da Pluggy.
        </p>
      </Secao>

      <Secao titulo="O que é medido">
        <p>Só o mínimo para saber se o app está sendo usado, sempre mostrado como números somados.</p>
        <Lista
          itens={[
            'Os dias em que cada pessoa usou o app, sem hora e sem o que foi feito.',
            'A data e a hora de cada login.',
            'A data dos primeiros passos, como cadastro, e-mail confirmado, 1ª conta, 1º lançamento, 1º OFX, banco conectado e bot ligado.',
            'Quantos e-mails saíram por dia.',
          ]}
        />
      </Secao>

      <Secao titulo="O que não é medido">
        <Lista
          itens={[
            'O seu IP não é guardado. Os limites contra tentativas de senha usam o IP só na memória, por 15 minutos.',
            'Não há rastreador, cookie de propaganda nem analytics de terceiros.',
            'Nenhum valor, descrição, conta ou categoria entra nas métricas.',
          ]}
        />
      </Secao>

      <Secao titulo="O que quem administra vê">
        <p>
          Os números somados, a lista de pessoas (nome, e-mail, gatinho, data do cadastro, último dia de uso, se entrou
          com e-mail ou Google e se a conta está ativa), os convites e o modo de cadastro.
        </p>
        <p className="font-semibold text-text">
          Quem administra não vê saldo, lançamento, conta ou categoria de ninguém, e não existe entrar como outra pessoa.
        </p>
        <p>
          Uma conta desativada não entra mais, mas os dados ficam guardados. Toda ação de quem administra fica num
          registro que ninguém apaga pelo app.
        </p>
      </Secao>

      <Secao titulo="Com quem os dados são trocados">
        <p>Só quando você usa o recurso.</p>
        <Lista
          itens={[
            'Google, para conferir quem você é ao entrar pelo Google.',
            'O provedor de e-mail do servidor, para entregar os códigos.',
            'Pluggy, se você conectar um banco pelo Open Finance. Só numa instalação própria, porque no site público essa conexão não existe.',
            'Telegram, nas mensagens com o bot.',
          ]}
        />
      </Secao>

      <Secao titulo="Apagar a conta">
        <p>Ainda não há um botão para isso no app. Peça a quem administra este cofrinho.</p>
      </Secao>

      <a href="#/" className="inline-block text-body font-semibold text-brand-text hover:underline">
        {autenticado ? 'Voltar para o app' : 'Voltar para o login'}
      </a>
    </main>
  )
}
