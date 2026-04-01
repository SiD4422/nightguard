'use client'
// src/hooks/useToast.ts
import { useState, useCallback } from 'react'

export type ToastType = 'success' | 'error' | 'info'

export interface Toast {
  id: string
  message: string
  type: ToastType
}

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([])

  const addToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).slice(2)
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 3500)
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  return { toasts, addToast, removeToast }
}

// ── Toaster UI component ──────────────────────────────────────────────────────
import type { FC } from 'react'

export const Toaster: FC<{ toasts: Toast[]; onRemove: (id: string) => void }> = ({ toasts, onRemove }) => {
  if (!toasts.length) return null

  const colors: Record<ToastType, { bg: string; border: string; text: string }> = {
    success: { bg: 'var(--green-dim)',  border: 'rgba(82,200,122,0.25)',  text: 'var(--green)' },
    error:   { bg: 'var(--coral-dim)',  border: 'rgba(255,107,107,0.25)', text: 'var(--coral)' },
    info:    { bg: 'var(--blue-dim)',   border: 'rgba(79,142,247,0.25)',  text: 'var(--blue)'  },
  }

  return (
    <div style={{ position: 'fixed', bottom: 24, right: 24, display: 'flex', flexDirection: 'column', gap: 10, zIndex: 9999 }}>
      {toasts.map(toast => {
        const c = colors[toast.type]
        return (
          <div key={toast.id} onClick={() => onRemove(toast.id)} style={{
            background: c.bg, border: `1px solid ${c.border}`,
            borderRadius: 10, padding: '12px 16px',
            fontSize: 13, color: c.text,
            cursor: 'pointer', maxWidth: 320,
            animation: 'slideIn 0.2s ease',
          }}>
            {toast.message}
          </div>
        )
      })}
      <style jsx global>{`
        @keyframes slideIn { from { opacity:0; transform:translateX(20px); } to { opacity:1; transform:none; } }
      `}</style>
    </div>
  )
}
