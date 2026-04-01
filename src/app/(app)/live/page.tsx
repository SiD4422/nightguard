'use client'
// src/app/(app)/live/page.tsx
import { useState, useEffect, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { ThresholdConfig, ClenchLevel } from '@/types'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts'

const MAX_POINTS = 80

function classifyADC(adc: number, cfg: ThresholdConfig): ClenchLevel {
  if (adc < cfg.mild_threshold) return 'idle'
  if (adc < cfg.moderate_threshold) return 'mild'
  if (adc < cfg.severe_threshold) return 'moderate'
  return 'severe'
}

const LEVEL_COLORS: Record<ClenchLevel, string> = {
  idle: '#4e5a72', mild: '#52c87a', moderate: '#f5a623', severe: '#ff6b6b'
}

const DEFAULT_CONFIG: ThresholdConfig = {
  id: '', user_id: '',
  mild_threshold: 800, moderate_threshold: 2000, severe_threshold: 3200,
  debounce_ms: 300, updated_at: '',
}

export default function LivePage() {
  const supabase = createClient()
  const [config, setConfig] = useState<ThresholdConfig>(DEFAULT_CONFIG)
  const [dataPoints, setDataPoints] = useState<{ t: number; adc: number }[]>([])
  const [current, setCurrent] = useState(0)
  const [sessionPeak, setSessionPeak] = useState(0)
  const [currentLevel, setCurrentLevel] = useState<ClenchLevel>('idle')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const animRef = useRef<ReturnType<typeof setInterval>>()

  // Load thresholds from Supabase
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase.from('threshold_configs').select('*').eq('user_id', user.id).single()
        .then(({ data }) => { if (data) setConfig(data) })
    })
  }, [])

  // Supabase Realtime subscription — listens for new bruxism_events rows
  useEffect(() => {
    const channel = supabase
      .channel('live-events')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'bruxism_events',
      }, payload => {
        const adc = payload.new.adc_value as number
        const now = Date.now()
        setDataPoints(prev => {
          const next = [...prev, { t: now, adc }]
          return next.slice(-MAX_POINTS)
        })
        setCurrent(adc)
        setSessionPeak(prev => Math.max(prev, adc))
        setCurrentLevel(classifyADC(adc, config))
      })
      .subscribe()

    // Simulated local stream while no real ESP32 is connected
    animRef.current = setInterval(() => {
      const t2 = Date.now() / 1000
      const noise = Math.random() * 40
      const wave = Math.sin(t2 * 0.7) * 400 + Math.sin(t2 * 1.3) * 200 + 80
      const spike = Math.random() > 0.96 ? Math.random() * 2200 + 1000 : 0
      const adc = Math.round(Math.max(0, Math.min(4095, wave + spike + noise)))
      const now = Date.now()
      setDataPoints(prev => [...prev.slice(-MAX_POINTS + 1), { t: now, adc }])
      setCurrent(adc)
      setSessionPeak(prev => Math.max(prev, adc))
      setCurrentLevel(classifyADC(adc, config))
    }, 80)

    return () => {
      clearInterval(animRef.current)
      supabase.removeChannel(channel)
    }
  }, [config])

  const saveThresholds = async () => {
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('threshold_configs').upsert({
      ...config, user_id: user.id, updated_at: new Date().toISOString(),
    })
    setSaving(false); setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const chartData = dataPoints.map((p, i) => ({ i, adc: p.adc }))

  const SliderRow = ({ label, field, min = 0, max = 4095 }: {
    label: string; field: keyof ThresholdConfig; min?: number; max?: number
  }) => (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--text2)' }}>{label}</span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--teal)' }}>{config[field]}</span>
      </div>
      <input type="range" min={min} max={max} step="1"
        value={config[field] as number}
        onChange={e => setConfig(c => ({ ...c, [field]: parseInt(e.target.value) }))}
      />
    </div>
  )

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--text)' }}>Live Calibration</h1>
        <p style={{ fontSize: 13, color: 'var(--text3)', marginTop: 4 }}>Engineering debug view · ESP32 ADC stream</p>
      </div>

      {/* Live chart */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--teal)', animation: 'pulse 1.5s infinite' }} />
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--teal)' }}>LIVE STREAM · 80ms refresh</span>
          <span style={{ fontSize: 12, color: 'var(--text3)', marginLeft: 'auto' }}>ADC range: 0–4095</span>
        </div>

        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="i" hide />
            <YAxis domain={[0, 4095]} tick={{ fill: '#4e5a72', fontSize: 10 }} tickLine={false} axisLine={false}
              tickFormatter={v => `${(v/1000).toFixed(1)}k`} />
            <ReferenceLine y={config.mild_threshold}     stroke="rgba(82,200,122,0.5)"  strokeDasharray="3 3" />
            <ReferenceLine y={config.moderate_threshold} stroke="rgba(245,166,35,0.5)"  strokeDasharray="3 3" />
            <ReferenceLine y={config.severe_threshold}   stroke="rgba(255,107,107,0.5)" strokeDasharray="3 3" />
            <Line
              type="monotone" dataKey="adc"
              stroke="var(--teal)" strokeWidth={1.5}
              dot={false} isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>

        <div style={{ display: 'flex', gap: 28, marginTop: 16 }}>
          {[
            { label: 'Current ADC', value: current, color: 'var(--teal)' },
            { label: 'Session peak', value: sessionPeak, color: 'var(--amber)' },
          ].map(({ label, value, color }) => (
            <div key={label}>
              <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, color }}>{value}</div>
            </div>
          ))}
          <div>
            <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Classification</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, color: LEVEL_COLORS[currentLevel] }}>
              {currentLevel.charAt(0).toUpperCase() + currentLevel.slice(1)}
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {/* Sliders */}
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 20 }}>Threshold adjustment</div>
          <SliderRow label="Mild threshold" field="mild_threshold" />
          <SliderRow label="Moderate threshold" field="moderate_threshold" />
          <SliderRow label="Severe threshold" field="severe_threshold" />
          <SliderRow label="Debounce window (ms)" field="debounce_ms" min={50} max={1000} />
          <button onClick={saveThresholds} disabled={saving} style={{
            marginTop: 4, padding: '9px 20px', background: 'var(--teal)',
            color: '#0b1a18', border: 'none', borderRadius: 8,
            fontWeight: 600, fontSize: 13, cursor: 'pointer',
            opacity: saving ? 0.7 : 1,
          }}>
            {saved ? '✓ Saved' : saving ? 'Saving…' : 'Save thresholds'}
          </button>
        </div>

        {/* Classification table */}
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 14 }}>Current classification map</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr>
                {['Level','ADC range','Force','Action'].map(h => (
                  <th key={h} style={{ textAlign: 'left', fontSize: 11, color: 'var(--text3)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px', padding: '6px 10px', borderBottom: '1px solid var(--border)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                { level: 'Idle',     range: `0 – ${config.mild_threshold - 1}`,                                        force: '< 12 N',   action: 'No event',  color: 'var(--teal)' },
                { level: 'Mild',     range: `${config.mild_threshold} – ${config.moderate_threshold - 1}`,             force: '12–35 N',  action: 'Log',       color: 'var(--green)' },
                { level: 'Moderate', range: `${config.moderate_threshold} – ${config.severe_threshold - 1}`,           force: '35–60 N',  action: 'Alert',     color: 'var(--amber)' },
                { level: 'Severe',   range: `${config.severe_threshold} – 4095`,                                        force: '> 60 N',   action: 'Vibrate',   color: 'var(--coral)' },
              ].map(row => (
                <tr key={row.level}>
                  <td style={{ padding: '10px 10px', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ fontSize: 11, padding: '3px 9px', borderRadius: 20, background: `${row.color}20`, color: row.color, border: `1px solid ${row.color}40` }}>{row.level}</span>
                  </td>
                  <td style={{ padding: '10px 10px', borderBottom: '1px solid var(--border)', color: 'var(--text2)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{row.range}</td>
                  <td style={{ padding: '10px 10px', borderBottom: '1px solid var(--border)', color: 'var(--text2)' }}>{row.force}</td>
                  <td style={{ padding: '10px 10px', borderBottom: '1px solid var(--border)', color: row.color }}>{row.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <style jsx global>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
      `}</style>
    </div>
  )
}
