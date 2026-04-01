'use client'
// src/app/(app)/profile/page.tsx
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Profile } from '@/types'

export default function ProfilePage() {
  const supabase = createClient()
  const [profile, setProfile] = useState<Partial<Profile>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [email, setEmail] = useState('')

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      setEmail(user.email ?? '')
      supabase.from('profiles').select('*').eq('user_id', user.id).single()
        .then(({ data }) => {
          if (data) setProfile(data)
          setLoading(false)
        })
    })
  }, [])

  const save = async () => {
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('profiles').update({
      full_name: profile.full_name,
      date_of_birth: profile.date_of_birth,
      dentist_name: profile.dentist_name,
      dentist_email: profile.dentist_email,
      device_id: profile.device_id,
      updated_at: new Date().toISOString(),
    }).eq('user_id', user.id)
    setSaving(false); setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  if (loading) return <div style={{ color: 'var(--text3)', padding: 40 }}>Loading…</div>

  const Field = ({ label, field, type = 'text', placeholder = '' }: {
    label: string; field: keyof Profile; type?: string; placeholder?: string
  }) => (
    <div style={{ marginBottom: 18 }}>
      <label style={{ display: 'block', fontSize: 12, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>{label}</label>
      <input
        type={type} value={(profile[field] as string) ?? ''} placeholder={placeholder}
        onChange={e => setProfile(p => ({ ...p, [field]: e.target.value }))}
        style={{ width: '100%', padding: '10px 14px', background: 'var(--surface2)', border: '1px solid var(--border2)', borderRadius: 8, color: 'var(--text)', fontSize: 14, outline: 'none' }}
      />
    </div>
  )

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--text)' }}>Profile & settings</h1>
        <p style={{ fontSize: 13, color: 'var(--text3)', marginTop: 4 }}>Manage your patient profile and device pairing</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, maxWidth: 800 }}>
        {/* Personal info */}
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 20 }}>Personal information</div>
          <Field label="Full name" field="full_name" placeholder="Alex Chen" />
          <Field label="Date of birth" field="date_of_birth" type="date" />
          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>Email</label>
            <input value={email} disabled style={{ width: '100%', padding: '10px 14px', background: 'var(--surface3)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text3)', fontSize: 14 }} />
          </div>
        </div>

        {/* Dental team */}
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 20 }}>Dental team</div>
          <Field label="Dentist name" field="dentist_name" placeholder="Dr. Sarah Lee" />
          <Field label="Dentist email" field="dentist_email" type="email" placeholder="dentist@clinic.com" />

          <div style={{ marginTop: 8, padding: 12, background: 'var(--blue-dim)', borderRadius: 8, border: '1px solid rgba(79,142,247,0.2)', fontSize: 12, color: 'var(--blue)', lineHeight: 1.6 }}>
            Your dentist's email is used to pre-fill export reports. NightGuard never automatically contacts your dentist.
          </div>
        </div>

        {/* Device pairing */}
        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 4 }}>Device pairing</div>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>Enter the device ID printed on your NightGuard ESP32 mouthpiece</div>
          <div style={{ display: 'flex', gap: 12 }}>
            <input
              value={(profile.device_id as string) ?? ''}
              onChange={e => setProfile(p => ({ ...p, device_id: e.target.value }))}
              placeholder="NG-ESP32-XXXX"
              style={{ flex: 1, padding: '10px 14px', background: 'var(--surface2)', border: '1px solid var(--border2)', borderRadius: 8, color: 'var(--text)', fontSize: 14, fontFamily: 'var(--font-mono)', outline: 'none' }}
            />
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '10px 16px', borderRadius: 8, fontSize: 13,
              background: profile.device_id ? 'var(--green-dim)' : 'var(--surface3)',
              color: profile.device_id ? 'var(--green)' : 'var(--text3)',
              border: '1px solid ' + (profile.device_id ? 'rgba(82,200,122,0.2)' : 'transparent'),
            }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: profile.device_id ? 'var(--green)' : 'var(--text3)' }} />
              {profile.device_id ? 'Paired' : 'Not paired'}
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        <button onClick={save} disabled={saving} style={{
          padding: '10px 28px', background: 'var(--teal)', color: '#0b1a18',
          border: 'none', borderRadius: 8, fontWeight: 600, fontSize: 14,
          cursor: 'pointer', opacity: saving ? 0.7 : 1,
        }}>
          {saved ? '✓ Saved' : saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  )
}
