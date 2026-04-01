'use client'
// src/app/(app)/export/page.tsx
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { format, subDays } from 'date-fns'
import type { NightlySummary } from '@/types'

export default function ExportPage() {
  const [loading, setLoading] = useState<'csv' | 'pdf' | null>(null)
  const [range, setRange] = useState<7 | 30>(7)
  const supabase = createClient()

  const fetchSummaries = async (): Promise<NightlySummary[]> => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []
    const since = format(subDays(new Date(), range), 'yyyy-MM-dd')
    const { data } = await supabase
      .from('nightly_summaries')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', since)
      .order('date', { ascending: true })
    return data ?? []
  }

  const downloadCSV = async () => {
    setLoading('csv')
    const rows = await fetchSummaries()
    const headers = ['Date','Stress score','Duration (min)','Episodes','Peak ADC','Peak level','Cortisol proxy']
    const lines = rows.map(r =>
      [r.date, r.stress_score, r.total_duration_min, r.episode_count, r.peak_adc, r.peak_level, r.cortisol_proxy].join(',')
    )
    const csv = [headers.join(','), ...lines].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `nightguard_${range}day_report.csv`
    a.click()
    setLoading(null)
  }

  const downloadPDF = async () => {
    setLoading('pdf')
    const rows = await fetchSummaries()
    const { data: { user } } = await supabase.auth.getUser()

    // Dynamic import to keep bundle lean
    const { default: jsPDF } = await import('jspdf')
    const { default: autoTable } = await import('jspdf-autotable')

    const doc = new jsPDF()

    // Header
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(20)
    doc.setTextColor(0, 180, 150)
    doc.text('NightGuard — Clinical Bruxism Report', 20, 25)

    doc.setFontSize(10)
    doc.setTextColor(130, 140, 160)
    doc.text(`Patient: ${user?.email ?? 'Unknown'}   |   Period: Last ${range} days   |   Generated: ${format(new Date(), 'PPP')}`, 20, 35)

    doc.setDrawColor(30, 40, 60)
    doc.line(20, 40, 190, 40)

    // Summary stats
    if (rows.length > 0) {
      const avgScore = Math.round(rows.reduce((s, r) => s + r.stress_score, 0) / rows.length)
      const avgDuration = Math.round(rows.reduce((s, r) => s + r.total_duration_min, 0) / rows.length)
      const totalEpisodes = rows.reduce((s, r) => s + r.episode_count, 0)
      const maxADC = Math.max(...rows.map(r => r.peak_adc))
      const severeNights = rows.filter(r => r.peak_level === 'severe').length

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(13)
      doc.setTextColor(40, 50, 70)
      doc.text('Summary', 20, 52)

      const stats = [
        ['Average stress score', `${avgScore} / 100`],
        ['Average bruxism duration', `${avgDuration} min / night`],
        ['Total episodes logged', `${totalEpisodes}`],
        ['Highest force recorded', `${maxADC} ADC`],
        ['Nights with severe events', `${severeNights} of ${rows.length}`],
      ]

      doc.setFontSize(11)
      stats.forEach(([k, v], i) => {
        doc.setTextColor(100, 110, 130)
        doc.text(k, 22, 62 + i * 11)
        doc.setTextColor(30, 40, 60)
        doc.text(v, 130, 62 + i * 11)
      })
    }

    // Table
    autoTable(doc, {
      startY: 125,
      head: [['Date', 'Score', 'Duration', 'Episodes', 'Peak level', 'Cortisol']],
      body: rows.map(r => [
        r.date, r.stress_score, `${r.total_duration_min} min`,
        r.episode_count, r.peak_level, r.cortisol_proxy.toFixed(1),
      ]),
      styles: { fontSize: 9, textColor: [40, 50, 70] },
      headStyles: { fillColor: [0, 180, 150], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    })

    // Footer
    const pageCount = doc.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i)
      doc.setFontSize(9)
      doc.setTextColor(150)
      doc.text('NightGuard Dental IoT Monitor — For clinical use only. Consult your dentist or physician.', 20, 285)
    }

    doc.save(`nightguard_clinical_report_${range}days.pdf`)
    setLoading(null)
  }

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--text)' }}>Clinical Export</h1>
        <p style={{ fontSize: 13, color: 'var(--text3)', marginTop: 4 }}>Generate reports for your dental or medical team</p>
      </div>

      {/* Range selector */}
      <div className="card" style={{ marginBottom: 20, maxWidth: 600 }}>
        <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 14 }}>Report date range</div>
        <div style={{ display: 'flex', gap: 10 }}>
          {([7, 30] as const).map(r => (
            <button key={r} onClick={() => setRange(r)} style={{
              padding: '8px 20px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
              background: range === r ? 'var(--teal-dim)' : 'var(--surface2)',
              color: range === r ? 'var(--teal)' : 'var(--text2)',
              border: range === r ? '1px solid rgba(0,212,180,0.2)' : '1px solid var(--border2)',
            }}>Last {r} days</button>
          ))}
        </div>
      </div>

      {/* Export cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 600 }}>
        {/* CSV */}
        <div className="card" style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ width: 44, height: 44, borderRadius: 8, background: 'var(--green-dim)', border: '1px solid rgba(82,200,122,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 4 }}>Weekly CSV data export</div>
            <div style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6, marginBottom: 14 }}>
              All raw nightly data — timestamps, ADC values, episode durations, and stress scores. Importable into Excel, R, or Python for further analysis.
            </div>
            <button onClick={downloadCSV} disabled={loading !== null} style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '8px 16px', background: 'var(--surface2)',
              border: '1px solid var(--border2)', borderRadius: 8,
              color: 'var(--text2)', fontSize: 13, cursor: 'pointer',
              opacity: loading ? 0.7 : 1,
            }}>
              {loading === 'csv' ? 'Preparing…' : '↓ Download CSV'}
            </button>
          </div>
        </div>

        {/* PDF */}
        <div className="card" style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ width: 44, height: 44, borderRadius: 8, background: 'var(--coral-dim)', border: '1px solid rgba(255,107,107,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--coral)" strokeWidth="2">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><rect x="8" y="12" width="8" height="6" rx="1"/>
            </svg>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 4 }}>Clinical PDF report</div>
            <div style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6, marginBottom: 14 }}>
              A formatted summary with statistics and a nightly data table — ready to hand to your dentist or physician at your next appointment.
            </div>
            <button onClick={downloadPDF} disabled={loading !== null} style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '8px 16px', background: 'var(--surface2)',
              border: '1px solid var(--border2)', borderRadius: 8,
              color: 'var(--text2)', fontSize: 13, cursor: 'pointer',
              opacity: loading ? 0.7 : 1,
            }}>
              {loading === 'pdf' ? 'Generating PDF…' : '↓ Generate PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
