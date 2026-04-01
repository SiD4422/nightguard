'use client'
// src/components/layout/Sidebar.tsx
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Moon, Activity, Sliders, Download, User, LogOut } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import clsx from 'clsx'

const nav = [
  { href: '/dashboard',  label: 'Sleep report',  Icon: Moon },
  { href: '/analytics',  label: 'Analytics',     Icon: Activity },
  { href: '/live',       label: 'Calibration',   Icon: Sliders },
  { href: '/export',     label: 'Export report', Icon: Download },
  { href: '/profile',    label: 'Profile',       Icon: User },
]

export default function Sidebar({ userName }: { userName: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/auth/login')
  }

  const initials = userName.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase() || 'NG'

  return (
    <aside style={{
      width: 220, background: 'var(--surface)',
      borderRight: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column',
      padding: '28px 0', position: 'sticky', top: 0,
      height: '100vh', flexShrink: 0,
    }}>
      {/* Brand */}
      <div style={{ padding: '0 24px 24px', borderBottom: '1px solid var(--border)' }}>
        <div style={{
          width: 36, height: 36, borderRadius: 8, marginBottom: 10,
          background: 'var(--teal-dim)', border: '1px solid rgba(0,212,180,0.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="1.8">
            <path d="M12 2C8.5 2 7 5 7 7c0 1.5.5 3 1.5 4C10 13 10 15 10 17s-1 4-3 5c0 0 2 1 5 1s5-1 5-1c-2-1-3-3-3-5s0-4 1.5-6C16.5 10 17 8.5 17 7c0-2-1.5-5-5-5z"/>
          </svg>
        </div>
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 18, color: 'var(--text)' }}>NightGuard</div>
        <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: '0.5px', textTransform: 'uppercase' }}>Dental IoT Monitor</div>
      </div>

      {/* Nav */}
      <nav style={{ padding: '20px 12px', flex: 1 }}>
        {nav.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/')
          return (
            <Link key={href} href={href} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '9px 12px', borderRadius: 8, marginBottom: 2,
              fontSize: 14, fontWeight: 400, textDecoration: 'none',
              transition: 'all 0.15s',
              background: active ? 'var(--teal-dim)' : 'transparent',
              color: active ? 'var(--teal)' : 'var(--text2)',
              border: active ? '1px solid rgba(0,212,180,0.2)' : '1px solid transparent',
            }}>
              <Icon size={15} />
              {label}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding: '20px 24px 0', borderTop: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div style={{
            width: 32, height: 32, borderRadius: '50%',
            background: 'var(--teal-dim)', border: '1px solid rgba(0,212,180,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 600, color: 'var(--teal)',
          }}>{initials}</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{userName}</div>
            <div style={{ fontSize: 11, color: 'var(--text3)' }}>Patient</div>
          </div>
        </div>
        <button onClick={handleSignOut} style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'transparent', border: 'none',
          color: 'var(--text3)', fontSize: 13, cursor: 'pointer', padding: '4px 0',
        }}>
          <LogOut size={14} /> Sign out
        </button>
      </div>
    </aside>
  )
}
