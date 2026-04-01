'use client'
// src/components/ui/ErrorBoundary.tsx
import { Component, type ReactNode } from 'react'

interface Props { children: ReactNode; fallback?: ReactNode }
interface State { hasError: boolean; message: string }

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? (
        <div style={{
          background: 'var(--coral-dim)', border: '1px solid rgba(255,107,107,0.25)',
          borderRadius: 12, padding: 20, fontSize: 13, color: 'var(--coral)',
        }}>
          <div style={{ fontWeight: 500, marginBottom: 4 }}>Something went wrong</div>
          <div style={{ color: 'var(--text2)' }}>{this.state.message}</div>
          <button
            onClick={() => this.setState({ hasError: false, message: '' })}
            style={{ marginTop: 12, padding: '6px 14px', background: 'transparent', border: '1px solid rgba(255,107,107,0.4)', borderRadius: 6, color: 'var(--coral)', cursor: 'pointer', fontSize: 12 }}
          >
            Try again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
