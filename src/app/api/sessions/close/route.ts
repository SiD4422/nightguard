// src/app/api/sessions/close/route.ts
// Called when the user ends their sleep session (or via a scheduled job).
// Computes the nightly summary and upserts it into nightly_summaries.

import { createClient } from '@supabase/supabase-js'
import { createClient as serverClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { format } from 'date-fns'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const supabase = serverClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = session.user.id
  const { session_id } = await req.json()

  // Fetch all events for this session
  const { data: events } = await supabaseAdmin
    .from('bruxism_events')
    .select('adc_value, force_level, duration_ms, recorded_at')
    .eq('session_id', session_id)
    .eq('user_id', userId)
    .order('recorded_at', { ascending: true })

  if (!events || events.length === 0) {
    return NextResponse.json({ error: 'No events found' }, { status: 404 })
  }

  // Close the session
  const endedAt = new Date().toISOString()
  await supabaseAdmin.from('sleep_sessions')
    .update({ ended_at: endedAt })
    .eq('id', session_id)

  // Compute summary stats
  const nonIdleEvents = events.filter(e => e.force_level !== 'idle')
  const totalDurationMs = nonIdleEvents.reduce((s, e) => s + (e.duration_ms ?? 0), 0)
  const totalDurationMin = Math.round(totalDurationMs / 60000)
  const episodeCount = nonIdleEvents.length
  const peakADC = Math.max(...events.map(e => e.adc_value))
  const peakLevel = peakADC >= 3200 ? 'severe' : peakADC >= 2000 ? 'moderate' : peakADC >= 800 ? 'mild' : 'idle'

  // Stress score: normalise peak + frequency into 1–100
  const freqFactor = Math.min(1, episodeCount / 20)
  const peakFactor  = peakADC / 4095
  const stressScore = Math.round((freqFactor * 50 + peakFactor * 50))

  // Cortisol proxy (0–10)
  const cortisolProxy = parseFloat(((stressScore / 100) * 10).toFixed(2))

  const date = format(new Date(events[0].recorded_at), 'yyyy-MM-dd')

  await supabaseAdmin.from('nightly_summaries').upsert({
    user_id: userId,
    date,
    stress_score: stressScore,
    total_duration_min: totalDurationMin,
    episode_count: episodeCount,
    peak_adc: peakADC,
    peak_level: peakLevel,
    cortisol_proxy: cortisolProxy,
  })

  // Update session with computed stats
  await supabaseAdmin.from('sleep_sessions').update({
    stress_score: stressScore,
    total_duration_min: totalDurationMin,
    peak_adc: peakADC,
    peak_level: peakLevel,
    episode_count: episodeCount,
  }).eq('id', session_id)

  return NextResponse.json({ ok: true, stress_score: stressScore })
}
