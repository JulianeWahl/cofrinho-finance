import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Mascote } from '../components/Mascote'
import { Button, ButtonLink } from '../components/ui/Button'
import { href } from '../lib/router'

/** Tela cheia com o gatinho: endereço que não existe ou erro inesperado. */
function Aviso({ titulo, texto, acao }: { titulo: string; texto: string; acao: ReactNode }) {
  return (
    <section className="flex flex-col items-center gap-3 px-4 py-16 text-center" aria-labelledby="aviso-titulo">
      <Mascote tamanho={144} className="size-36" />
      <h1 id="aviso-titulo" className="mt-2 text-h1 lg:text-display">
        {titulo}
      </h1>
      <p className="max-w-md text-body text-text-muted">{texto}</p>
      <div className="mt-2">{acao}</div>
    </section>
  )
}

export function PaginaNaoEncontrada() {
  return (
    <Aviso
      titulo="Página não encontrada"
      texto="Este endereço não existe no Cofrinho. Pode ser um link antigo ou digitado errado."
      acao={
        <ButtonLink variant="primary" href={href('/panorama')}>
          Voltar ao Panorama
        </ButtonLink>
      }
    />
  )
}

export function AlgoDeuErrado() {
  return (
    <Aviso
      titulo="Algo deu errado"
      texto="Esta tela travou por um erro nosso. Seus dados estão salvos. Recarregar costuma resolver."
      acao={
        <Button variant="primary" onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      }
    />
  )
}

/** Segura o erro de uma tela para não derrubar o app inteiro. Troque a `key` para tentar de novo. */
export class ErroDaPagina extends Component<{ children: ReactNode }, { erro: boolean }> {
  state = { erro: false }

  static getDerivedStateFromError() {
    return { erro: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro na tela:', error, info.componentStack)
  }

  render() {
    return this.state.erro ? <AlgoDeuErrado /> : this.props.children
  }
}
