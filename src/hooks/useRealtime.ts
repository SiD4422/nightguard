'use client'
// src/hooks/useRealtime.ts
// Generic hook for subscribing to Supabase Realtime postgres_changes
import { useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'

interface Options {
  table: string
  event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*'
  filter?: string
  onData: (payload: Record<string, unknown>) => void
  enabled?: boolean
}

export function useRealtime({ table, event = '*', filter, onData, enabled = true }: Options) {
  const supabase = createClient()
  const channelRef = useRef<RealtimeChannel | null>(null)
  const onDataRef = useRef(onData)
  onDataRef.current = onData

  useEffect(() => {
    if (!enabled) return

    const channelConfig: Record<string, string> = {
      event,
      schema: 'public',
      table,
    }
    if (filter) channelConfig.filter = filter

    channelRef.current = supabase
      .channel(`realtime-${table}-${Math.random()}`)
      .on('postgres_changes' as any, channelConfig, (payload: any) => {
        onDataRef.current(payload.new as Record<string, unknown>)
      })
      .subscribe()

    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current)
    }
  }, [table, event, filter, enabled])
}
