import { Component, type ReactNode } from 'react'
import { logError } from '@/lib/logger'

interface Props {
  children?: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    logError(error, 'ErrorBoundary')
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid min-h-dvh place-items-center px-4">
          <div className="surface max-w-md rounded-2xl p-8 text-center">
            <h1 className="text-xl font-semibold text-foreground">Something went wrong</h1>
            <p className="mt-2 text-sm text-muted-foreground">Please refresh the page.</p>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}