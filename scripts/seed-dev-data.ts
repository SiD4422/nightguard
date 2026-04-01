// scripts/seed-dev-data.ts
// Populates nightly_summaries and sleep_sessions with 30 days of
// realistic bruxism patterns for local development.
//
// Usage:  npx ts-node -r tsconfig-paths/register scripts/seed-dev-data.ts
//         (requires NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in env)

import { createClient } from '@supabase/supabase-js'
import { format, subDays } from 'date-fns'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const USER_ID = process.env.SEED_USER_ID!  // paste your Supabase auth user UUID

function jitter(base: number, variance: number) {
  return Math.round(base + (Math.random() - 0.5) * 2 * variance)
}

// Sunday/Monday tension cycle — worst nights first
const DOW_MULTIPLIER = [1.4, 1.2, 1.0, 0.9, 0.8, 0.85, 1.1]  // Sun=0 … Sat=6

async function main() {
  if (!USER_ID) throw new Error('Set SEED_USER_ID env var to your user UUID')

  const sessions = []
  const summaries = []

  for (let i = 29; i >= 0; i--) {
    const date = subDays(new Date(), i)
    const dow = date.getDay()
    const mult = DOW_MULTIPLIER[dow]

    const baseScore = jitter(55, 15)
    const stressScore = Math.max(1, Math.min(100, Math.round(baseScore * mult)))
    const totalDurationMin = jitter(38, 12)
    const episodeCount = jitter(5, 3)
    const peakADC = jitter(2400, 700)
    const peakLevel = peakADC >= 3200 ? 'severe' : peakADC >= 2000 ? 'moderate' : 'mild'
    const cortisolProxy = parseFloat(((stressScore / 100) * 10).toFixed(2))

    const sessionStartHour = 22
    const startedAt = new Date(date)
    startedAt.setHours(sessionStartHour, Math.floor(Math.random() * 60), 0, 0)
    const endedAt = new Date(startedAt.getTime() + 7.5 * 3600 * 1000)

    sessions.push({
      user_id: USER_ID,
      started_at: startedAt.toISOString(),
      ended_at: endedAt.toISOString(),
      stress_score: stressScore,
      total_duration_min: totalDurationMin,
      peak_adc: peakADC,
      peak_level: peakLevel,
      episode_count: episodeCount,
    })

    summaries.push({
      user_id: USER_ID,
      date: format(date, 'yyyy-MM-dd'),
      stress_score: stressScore,
      total_duration_min: totalDurationMin,
      episode_count: episodeCount,
      peak_adc: peakADC,
      peak_level: peakLevel,
      cortisol_proxy: cortisolProxy,
    })
  }

  console.log('Inserting 30 sleep sessions…')
  const { error: sErr } = await supabase.from('sleep_sessions').insert(sessions)
  if (sErr) { console.error('Sessions error:', sErr); process.exit(1) }

  console.log('Upserting 30 nightly summaries…')
  const { error: nErr } = await supabase.from('nightly_summaries').upsert(summaries)
  if (nErr) { console.error('Summaries error:', nErr); process.exit(1) }

  // Generate bruxism_events for the latest session (for timeline chart)
  const { data: latestSession } = await supabase
    .from('sleep_sessions')
    .select('id, started_at')
    .eq('user_id', USER_ID)
    .order('started_at', { ascending: false })
    .limit(1)
    .single()

  if (latestSession) {
    console.log('Generating timeline events for latest session…')
    const events = []
    const sessionStart = new Date(latestSession.started_at).getTime()

    for (let minute = 0; minute < 480; minute++) {
      // Simulate bruxism spikes at 90-min REM boundaries
      const remPhase = Math.floor(minute / 90)
      const withinRem = minute % 90
      const isSpike = withinRem > 70 && withinRem < 80

      const baseADC = isSpike
        ? jitter(2600 + remPhase * 200, 400)
        : jitter(120, 80)

      if (baseADC > 800) {
        const level = baseADC >= 3200 ? 'severe' : baseADC >= 2000 ? 'moderate' : 'mild'
        events.push({
          session_id: latestSession.id,
          user_id: USER_ID,
          recorded_at: new Date(sessionStart + minute * 60000).toISOString(),
          adc_value: Math.min(4095, baseADC),
          force_level: level,
          duration_ms: jitter(8000, 4000),
        })
      }
    }

    const { error: eErr } = await supabase.from('bruxism_events').insert(events)
    if (eErr) console.error('Events error:', eErr)
    else console.log(`Inserted ${events.length} bruxism events`)
  }

  console.log('✅ Seed complete!')
}

main().catch(console.error)
