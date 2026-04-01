// src/app/(app)/dashboard/page.tsx
import { createClient } from '@/lib/supabase/server'
import { format } from 'date-fns'
import type { SleepSession, NightlySummary } from '@/types'
import ScoreRing from '@/components/ui/ScoreRing'
import MetricCard from '@/components/ui/MetricCard'
import TimelineChart from '@/components/charts/TimelineChart'
import InsightCard from '@/components/ui/InsightCard'
import { generateInsights } from '@/lib/utils/insights'

export default async function DashboardPage() {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return null

  // Latest sleep session
  const { data: latestSession } = await supabase
    .from('sleep_sessions')
    .select('*')
    .eq('user_id', session.user.id)
    .order('started_at', { ascending: false })
    .limit(1)
    .single() as { data: SleepSession | null }

  // Last 7 days of events for timeline
  const lastNight = latestSession?.started_at
    ? new Date(latestSession.started_at)
    : new Date(Date.now() - 86400000)

  const sessionStart = format(lastNight, "yyyy-MM-dd'T'HH:mm:ssxxx")

  const { data: events } = await supabase
    .from('bruxism_events')
    .select('recorded_at, adc_value')
    .eq('session_id', latestSession?.id ?? '')
    .order('recorded_at', { ascending: true })

  // 30-day summaries for insights
  const thirtyDaysAgo = format(new Date(Date.now() - 30 * 86400000), 'yyyy-MM-dd')
  const { data: summaries } = await supabase
    .from('nightly_summaries')
    .select('*')
    .eq('user_id', session.user.id)
    .gte('date', thirtyDaysAgo)
    .order('date', { ascending: false }) as { data: NightlySummary[] | null }

  const insights = generateInsights(summaries ?? [])

  const score = latestSession?.stress_score ?? 0
  const scoreColor = score > 70 ? 'var(--coral)' : score > 45 ? 'var(--amber)' : 'var(--green)'
  const scoreLabel = score > 70 ? 'High sleep stress' : score > 45 ? 'Moderate sleep stress' : 'Low sleep stress'

  const peakLevel = latestSession?.peak_level ?? 'idle'
  const levelColors: Record<string, string> = {
    idle: 'var(--teal)', mild: 'var(--green)', moderate: 'var(--amber)', severe: 'var(--coral)'
  }

  const timelinePoints = (events ?? []).map(e => ({
    time: format(new Date(e.recorded_at), 'HH:mm'),
    adc: e.adc_value,
  }))

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--text)' }}>
            Nightly Sleep Report
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', marginTop: 4 }}>
            {latestSession
              ? `${format(new Date(latestSession.started_at), 'EEEE, MMMM d, yyyy')} · ${format(new Date(latestSession.started_at), 'h:mm a')} – ${latestSession.ended_at ? format(new Date(latestSession.ended_at), 'h:mm a') : 'ongoing'}`
              : 'No session recorded yet — pair your ESP32 device to begin'
            }
          </p>
        </div>
      </div>

      {/* Score hero */}
      <div style={{
        background: 'var(--surface)', border: '1px solid var(--border2)',
        borderRadius: 16, padding: '28px 32px', marginBottom: 20,
        display: 'flex', alignItems: 'center', gap: 40,
      }}>
        <ScoreRing score={score} color={scoreColor} />
        <div>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 22, marginBottom: 6 }}>{scoreLabel}</h2>
          <p style={{ fontSize: 13, color: 'var(--text2)', maxWidth: 380, lineHeight: 1.7 }}>
            {latestSession
              ? `Your jaw clenching generated ${latestSession.episode_count ?? 0} episodes. Peak force reached ${latestSession.peak_level ?? 'unknown'} level.`
              : 'Connect your NightGuard mouthpiece to start recording sleep data.'}
          </p>
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, padding: '4px 10px', borderRadius: 20, background: 'var(--amber-dim)', color: 'var(--amber)', border: '1px solid rgba(245,166,35,0.2)' }}>
              {score > 45 ? 'Moderate' : 'Low'} stress
            </span>
            <span style={{ fontSize: 11, padding: '4px 10px', borderRadius: 20, background: `${levelColors[peakLevel]}20`, color: levelColors[peakLevel], border: `1px solid ${levelColors[peakLevel]}40` }}>
              Peak: {peakLevel}
            </span>
          </div>
        </div>
      </div>

      {/* Metric cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 20 }}>
        <MetricCard
          label="Total bruxism duration"
          value={`${latestSession?.total_duration_min ?? 0}`}
          unit="min"
          sub={`Across ${latestSession?.episode_count ?? 0} episodes`}
          color="var(--teal)"
        />
        <MetricCard
          label="Peak clench force"
          value={peakLevel.charAt(0).toUpperCase() + peakLevel.slice(1)}
          sub={`${latestSession?.peak_adc ?? 0} / 4095 ADC raw`}
          color={levelColors[peakLevel]}
        />
        <MetricCard
          label="Cortisol proxy index"
          value={((score / 100) * 10).toFixed(1)}
          unit="/ 10"
          sub="7-day trend basis"
          color="var(--blue)"
        />
      </div>

      {/* Timeline chart */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>Nightly clench force timeline</div>
            <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>Force intensity across sleep session</div>
          </div>
          <div style={{ display: 'flex', gap: 14, fontSize: 12, color: 'var(--text3)', alignItems: 'center' }}>
            <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: 'var(--amber)', marginRight: 5 }}/>Clench force</span>
            <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: 'rgba(0,212,180,0.5)', marginRight: 5 }}/>Mild threshold</span>
          </div>
        </div>
        <TimelineChart data={timelinePoints} />
      </div>

      {/* Insights */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {insights.map((insight, i) => (
          <InsightCard key={i} icon={insight.icon} title={insight.title} body={insight.body} />
        ))}
      </div>
    </div>
  )
}
