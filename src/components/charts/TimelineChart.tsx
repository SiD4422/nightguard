'use client'
// src/components/charts/TimelineChart.tsx
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer
} from 'recharts'
import type { TimelinePoint } from '@/types'

interface Props {
  data: TimelinePoint[]
}

const MOCK_DATA: TimelinePoint[] = Array.from({ length: 48 }, (_, i) => {
  const hour = Math.floor(22 + i / 6) % 24
  const min = (i % 6) * 10
  const t = i / 48
  const base = Math.sin(t * Math.PI * 3) * 800 + 200
  const spike = (t > 0.55 && t < 0.65) ? 2800 : (t > 0.38 && t < 0.44) ? 1900 : 0
  const noise = Math.random() * 80
  return {
    time: `${String(hour).padStart(2,'0')}:${String(min).padStart(2,'0')}`,
    adc: Math.max(0, Math.round(base + spike + noise)),
  }
})

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  const val = payload[0].value as number
  const level = val < 800 ? 'Idle' : val < 2000 ? 'Mild' : val < 3200 ? 'Moderate' : 'Severe'
  const color = val < 800 ? '#00d4b4' : val < 2000 ? '#52c87a' : val < 3200 ? '#f5a623' : '#ff6b6b'
  return (
    <div style={{
      background: '#1a2235', border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: 8, padding: '10px 14px', fontSize: 12,
    }}>
      <div style={{ color: '#8b96b0', marginBottom: 4 }}>{label}</div>
      <div style={{ color: '#f0f4ff', fontFamily: 'var(--font-mono)' }}>{val} ADC</div>
      <div style={{ color }}>{level}</div>
    </div>
  )
}

export default function TimelineChart({ data }: Props) {
  const chartData = data.length > 0 ? data : MOCK_DATA

  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
        <defs>
          <linearGradient id="adcGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f5a623" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#f5a623" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis
          dataKey="time"
          tick={{ fill: '#4e5a72', fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: 'rgba(255,255,255,0.07)' }}
          interval={5}
        />
        <YAxis
          domain={[0, 4095]}
          tick={{ fill: '#4e5a72', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={v => v === 0 ? '0' : `${(v/1000).toFixed(1)}k`}
        />
        <Tooltip content={<CustomTooltip />} />
        <ReferenceLine y={800}  stroke="rgba(82,200,122,0.4)"  strokeDasharray="4 4" label={{ value: 'mild', fill: '#52c87a', fontSize: 10, position: 'insideTopRight' }} />
        <ReferenceLine y={2000} stroke="rgba(245,166,35,0.4)" strokeDasharray="4 4" label={{ value: 'moderate', fill: '#f5a623', fontSize: 10, position: 'insideTopRight' }} />
        <ReferenceLine y={3200} stroke="rgba(255,107,107,0.4)" strokeDasharray="4 4" label={{ value: 'severe', fill: '#ff6b6b', fontSize: 10, position: 'insideTopRight' }} />
        <Area
          type="monotone"
          dataKey="adc"
          stroke="#f5a623"
          strokeWidth={2}
          fill="url(#adcGradient)"
          dot={false}
          activeDot={{ r: 4, fill: '#f5a623', strokeWidth: 0 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
