// src/components/ui/InsightCard.tsx
interface InsightCardProps {
  icon: string
  title: string
  body: string
}

export default function InsightCard({ icon, title, body }: InsightCardProps) {
  return (
    <div style={{
      background: 'var(--surface2)', border: '1px solid var(--border)',
      borderRadius: 12, padding: 16, display: 'flex', gap: 12, alignItems: 'flex-start',
    }}>
      <div style={{ fontSize: 20, flexShrink: 0 }}>{icon}</div>
      <div style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6 }}>
        <span style={{ color: 'var(--text)', fontWeight: 500 }}>{title}: </span>
        {body}
      </div>
    </div>
  )
}
