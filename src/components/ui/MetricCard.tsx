// src/components/ui/MetricCard.tsx
interface MetricCardProps {
  label: string
  value: string
  unit?: string
  sub?: string
  color?: string
  trend?: { direction: 'up' | 'down'; text: string }
}

export default function MetricCard({ label, value, unit, sub, color = 'var(--teal)', trend }: MetricCardProps) {
  return (
    <div className="card card-hover" style={{ transition: 'border-color 0.15s' }}>
      <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 10 }}>
        {label}
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 26, fontWeight: 500, color, lineHeight: 1 }}>
        {value}
        {unit && <span style={{ fontSize: 14, color: 'var(--text3)', marginLeft: 3 }}>{unit}</span>}
      </div>
      {sub && <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 6 }}>{sub}</div>}
      {trend && (
        <div style={{
          fontSize: 12, marginTop: 8,
          color: trend.direction === 'up' ? 'var(--coral)' : 'var(--green)',
        }}>
          {trend.direction === 'up' ? '↑' : '↓'} {trend.text}
        </div>
      )}
    </div>
  )
}
