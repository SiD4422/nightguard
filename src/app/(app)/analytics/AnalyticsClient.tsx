'use client'
// src/app/(app)/analytics/AnalyticsClient.tsx
import { useState, useMemo } from 'react'
import { format, getDay, parseISO } from 'date-fns'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts'
import type { NightlySummary } from '@/types'

const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const HOURS = ['10pm','11pm','12am','1am','2am','3am','4am','5am']

function barColor(score: number) {
  if (score > 70) return '#ff6b6b'
  if (score > 50) return '#f5a623'
  return '#00d4b4'
}

interface Props { summaries: NightlySummary[] }

export default function AnalyticsClient({ summaries }: Props) {
  const [view, setView] = useState<'week' | 'month'>('week')

  // Weekly bar data (last 7 days)
  const weekData = useMemo(() => {
    const last7 = summaries.slice(-7)
    return last7.map(s => ({
      label: format(parseISO(s.date), 'EEE'),
      score: s.stress_score,
    }))
  }, [summaries])

  // Monthly bar data (group by week)
  const monthData = useMemo(() => {
    const weeks: { label: string; sum: number; count: number }[] = []
    summaries.forEach((s, i) => {
      const weekIdx = Math.floor(i / 7)
      if (!weeks[weekIdx]) weeks[weekIdx] = { label: `W${weekIdx + 1}`, sum: 0, count: 0 }
      weeks[weekIdx].sum += s.stress_score
      weeks[weekIdx].count += 1
    })
    return weeks.map(w => ({ label: w.label, score: Math.round(w.sum / w.count) }))
  }, [summaries])

  // Day-of-week averages
  const dowAverages = useMemo(() => {
    const totals: Record<number, { sum: number; count: number }> = {}
    summaries.forEach(s => {
      const d = getDay(parseISO(s.date))
      if (!totals[d]) totals[d] = { sum: 0, count: 0 }
      totals[d].sum += s.stress_score
      totals[d].count++
    })
    return [0,1,2,3,4,5,6].map(d => ({
      day: DAY_NAMES[d],
      score: totals[d] ? Math.round(totals[d].sum / totals[d].count) : 0,
    })).sort((a, b) => b.score - a.score).slice(0, 5)
  }, [summaries])

  // Heatmap — 7 days × 8 hours, random for now (real data from bruxism_events hourly aggregation)
  const heatmap = useMemo(() => {
    return ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => ({
      day,
      hours: HOURS.map(() => Math.random()),
    }))
  }, [])

  const chartData = view === 'week' ? weekData : monthData

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null
    return (
      <div style={{ background: '#1a2235', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
        <div style={{ color: '#8b96b0', marginBottom: 4 }}>{label}</div>
        <div style={{ color: '#f0f4ff' }}>Score: {payload[0].value}</div>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--text)' }}>Long-term Analytics</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', marginTop: 4 }}>Cortisol proxy trends · 30-day window</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['week','month'] as const).map(v => (
            <button key={v} onClick={() => setView(v)} style={{
              padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
              background: view === v ? 'var(--teal-dim)' : 'var(--surface2)',
              color: view === v ? 'var(--teal)' : 'var(--text2)',
              border: view === v ? '1px solid rgba(0,212,180,0.2)' : '1px solid var(--border2)',
            }}>
              {v === 'week' ? 'Weekly' : 'Monthly'}
            </button>
          ))}
        </div>
      </div>

      {/* Main bar chart + day-of-week */}
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 14, marginBottom: 20 }}>
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 4 }}>Average nightly bruxism intensity</div>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 18 }}>
            {view === 'week' ? 'Past 7 nights · sleep stress score' : 'Past 4 weeks · weekly average'}
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#4e5a72', fontSize: 12 }} tickLine={false} axisLine={{ stroke: 'rgba(255,255,255,0.07)' }} />
              <YAxis domain={[0,100]} tick={{ fill: '#4e5a72', fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
              <Bar dataKey="score" radius={[6,6,0,0]}>
                {chartData.map((entry, i) => (
                  <Cell key={i} fill={barColor(entry.score)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 14 }}>Weekday stress pattern</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {dowAverages.map(({ day, score }) => (
              <div key={day}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                  <span style={{ fontSize: 12, color: 'var(--text2)' }}>{day}</span>
                  <span style={{ fontSize: 12, fontWeight: 500, color: barColor(score) }}>{score}</span>
                </div>
                <div style={{ height: 5, background: 'var(--surface3)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ width: `${score}%`, height: '100%', background: barColor(score), borderRadius: 3, transition: 'width 0.6s ease' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Heatmap */}
      <div className="card">
        <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 4 }}>Hourly bruxism heatmap</div>
        <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>Intensity by hour across the past 4 weeks</div>

        {/* Hour labels */}
        <div style={{ display: 'flex', marginBottom: 6, marginLeft: 38 }}>
          {HOURS.map(h => (
            <div key={h} style={{ flex: 1, fontSize: 10, color: 'var(--text3)', textAlign: 'center' }}>{h}</div>
          ))}
        </div>

        {/* Grid rows */}
        {heatmap.map(({ day, hours }) => (
          <div key={day} style={{ display: 'flex', alignItems: 'center', marginBottom: 4 }}>
            <div style={{ width: 34, fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>{day}</div>
            {hours.map((intensity, hi) => {
              let bg = 'rgba(0,212,180,0.1)'
              if (intensity > 0.8) bg = 'rgba(255,107,107,0.88)'
              else if (intensity > 0.6) bg = 'rgba(255,107,107,0.55)'
              else if (intensity > 0.4) bg = 'rgba(245,166,35,0.6)'
              else if (intensity > 0.2) bg = 'rgba(245,166,35,0.3)'
              return (
                <div key={hi} style={{ flex: 1, height: 26, borderRadius: 4, background: bg, margin: '0 2px', transition: 'opacity 0.2s' }}
                  title={`${day} ${HOURS[hi]}: ${Math.round(intensity * 100)}% intensity`} />
              )
            })}
          </div>
        ))}

        {/* Legend */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 11, color: 'var(--text3)' }}>
          <span>Low</span>
          {['rgba(0,212,180,0.1)','rgba(245,166,35,0.3)','rgba(245,166,35,0.6)','rgba(255,107,107,0.55)','rgba(255,107,107,0.88)'].map((bg, i) => (
            <div key={i} style={{ width: 14, height: 14, borderRadius: 2, background: bg }} />
          ))}
          <span>High</span>
        </div>
      </div>
    </div>
  )
}
