import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { reportError } from '@/app/errors/errorReporter'

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error): void {
    reportError(error, 'render')
  }

  private goHome = () => {
    window.location.hash = '#/'
    this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="min-h-screen bg-page flex items-center justify-center p-6">
        <div role="alert" className="max-w-md w-full bg-card border border-red rounded-lg p-6 space-y-4">
          <h1 className="text-lg font-semibold text-ink">Une erreur est survenue</h1>
          <p className="text-sm text-muted break-words">{error.message}</p>
          <div className="flex gap-2">
            <Button onClick={() => window.location.reload()}>Recharger</Button>
            <Button variant="secondary" onClick={this.goHome}>Retour à l'accueil</Button>
          </div>
        </div>
      </div>
    )
  }
}
