// src/app/(app)/analytics/page.tsx
import { createClient } from '@/lib/supabase/server'
import { format, subDays } from 'date-fns'
import type { NightlySummary } from '@/types'
import AnalyticsClient from './AnalyticsClient'

export default async function AnalyticsPage() {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return null

  const thirtyDaysAgo = format(subDays(new Date(), 30), 'yyyy-MM-dd')

  const { data: summaries } = await supabase
    .from('nightly_summaries')
    .select('*')
    .eq('user_id', session.user.id)
    .gte('date', thirtyDaysAgo)
    .order('date', { ascending: true }) as { data: NightlySummary[] | null }

  return <AnalyticsClient summaries={summaries ?? []} />
}
