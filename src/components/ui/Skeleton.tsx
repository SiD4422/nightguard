// src/components/ui/Skeleton.tsx
// Animated placeholder while server data loads

interface SkeletonProps {
  width?: string | number
  height?: string | number
  borderRadius?: string | number
  className?: string
}

export function Skeleton({ width = '100%', height = 20, borderRadius = 6 }: SkeletonProps) {
  return (
    <div style={{
      width, height, borderRadius,
      background: 'var(--surface2)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.04), transparent)',
        animation: 'shimmer 1.6s infinite',
      }} />
      <style jsx>{`
        @keyframes shimmer {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div>
      <Skeleton height={80} borderRadius={16} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 14, marginTop: 14 }}>
        <Skeleton height={110} borderRadius={12} />
        <Skeleton height={110} borderRadius={12} />
        <Skeleton height={110} borderRadius={12} />
      </div>
      <Skeleton height={280} borderRadius={12} style={{ marginTop: 14 }} />
    </div>
  )
}
