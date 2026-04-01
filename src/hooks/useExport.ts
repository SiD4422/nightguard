'use client'
// src/hooks/useExport.ts
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { format, subDays } from 'date-fns'
import type { NightlySummary, Profile } from '@/types'

export function useExport() {
  const supabase = createClient()
  const [loading, setLoading] = useState<'csv' | 'pdf' | null>(null)

  const fetchData = async (days: number): Promise<{ summaries: NightlySummary[]; profile: Partial<Profile> | null }> => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { summaries: [], profile: null }

    const since = format(subDays(new Date(), days), 'yyyy-MM-dd')

    const [{ data: summaries }, { data: profile }] = await Promise.all([
      supabase
        .from('nightly_summaries')
        .select('*')
        .eq('user_id', user.id)
        .gte('date', since)
        .order('date', { ascending: true }),
      supabase
        .from('profiles')
        .select('full_name, dentist_name, dentist_email')
        .eq('user_id', user.id)
        .single(),
    ])

    return { summaries: summaries ?? [], profile }
  }

  const downloadCSV = async (days: number) => {
    setLoading('csv')
    try {
      const { summaries } = await fetchData(days)
      const headers = ['Date', 'Stress score', 'Duration (min)', 'Episodes', 'Peak ADC', 'Peak level', 'Cortisol proxy']
      const rows = summaries.map(r =>
        [r.date, r.stress_score, r.total_duration_min, r.episode_count, r.peak_adc, r.peak_level, r.cortisol_proxy].join(',')
      )
      const csv = [headers.join(','), ...rows].join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `nightguard_${days}day_${format(new Date(), 'yyyyMMdd')}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setLoading(null)
    }
  }

  const downloadPDF = async (days: number) => {
    setLoading('pdf')
    try {
      const { summaries, profile } = await fetchData(days)
      const { default: jsPDF } = await import('jspdf')
      const { default: autoTable } = await import('jspdf-autotable')

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const pageW = doc.internal.pageSize.getWidth()

      // ── Cover header ───────────────────────────────────────────────────────
      doc.setFillColor(11, 15, 26)
      doc.rect(0, 0, pageW, 45, 'F')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(22)
      doc.setTextColor(0, 212, 180)
      doc.text('NightGuard', 20, 20)

      doc.setFontSize(11)
      doc.setTextColor(200, 210, 230)
      doc.text('Clinical Bruxism Monitoring Report', 20, 28)

      doc.setFontSize(9)
      doc.setTextColor(140, 150, 170)
      doc.text(`Generated: ${format(new Date(), 'PPP')}   |   Period: Last ${days} days`, 20, 38)

      // ── Patient info block ─────────────────────────────────────────────────
      let y = 55
      doc.setFontSize(10)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(60, 70, 90)
      doc.text('Patient information', 20, y)
      y += 8

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(80, 90, 110)

      const patientInfo = [
        ['Patient name', profile?.full_name ?? '—'],
        ['Dentist', profile?.dentist_name ?? '—'],
        ['Dentist email', profile?.dentist_email ?? '—'],
        ['Report period', `${format(subDays(new Date(), days), 'PPP')} – ${format(new Date(), 'PPP')}`],
      ]

      patientInfo.forEach(([label, value]) => {
        doc.setTextColor(120, 130, 150)
        doc.text(label, 20, y)
        doc.setTextColor(40, 50, 70)
        doc.text(value, 90, y)
        y += 7
      })

      // ── Summary stats box ──────────────────────────────────────────────────
      y += 4
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(60, 70, 90)
      doc.text('Summary statistics', 20, y)
      y += 8

      if (summaries.length > 0) {
        const avg = (arr: number[]) => Math.round(arr.reduce((a, b) => a + b, 0) / arr.length)
        const stats = [
          ['Nights recorded', `${summaries.length}`],
          ['Average stress score', `${avg(summaries.map(s => s.stress_score))} / 100`],
          ['Average bruxism duration', `${avg(summaries.map(s => s.total_duration_min))} min/night`],
          ['Total episodes', `${summaries.reduce((a, s) => a + s.episode_count, 0)}`],
          ['Nights with severe events', `${summaries.filter(s => s.peak_level === 'severe').length}`],
          ['Peak ADC recorded', `${Math.max(...summaries.map(s => s.peak_adc))}`],
          ['Avg cortisol proxy', `${(summaries.reduce((a, s) => a + Number(s.cortisol_proxy), 0) / summaries.length).toFixed(1)} / 10`],
        ]

        // Two-column stat layout
        const col1 = stats.slice(0, 4)
        const col2 = stats.slice(4)
        const startY = y

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9)

        col1.forEach(([label, value], i) => {
          doc.setTextColor(120, 130, 150)
          doc.text(label, 20, startY + i * 8)
          doc.setTextColor(40, 50, 70)
          doc.text(value, 75, startY + i * 8)
        })

        col2.forEach(([label, value], i) => {
          doc.setTextColor(120, 130, 150)
          doc.text(label, 110, startY + i * 8)
          doc.setTextColor(40, 50, 70)
          doc.text(value, 165, startY + i * 8)
        })

        y = startY + Math.max(col1.length, col2.length) * 8 + 10
      }

      // ── Nightly data table ─────────────────────────────────────────────────
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(60, 70, 90)
      doc.text('Nightly data', 20, y)
      y += 4

      const levelColor = (level: string): [number, number, number] => {
        if (level === 'severe')   return [255, 107, 107]
        if (level === 'moderate') return [245, 166, 35]
        if (level === 'mild')     return [82, 200, 122]
        return [0, 212, 180]
      }

      autoTable(doc, {
        startY: y,
        head: [['Date', 'Score', 'Duration', 'Episodes', 'Peak level', 'Cortisol']],
        body: summaries.map(r => [
          r.date,
          r.stress_score,
          `${r.total_duration_min} min`,
          r.episode_count,
          r.peak_level.charAt(0).toUpperCase() + r.peak_level.slice(1),
          Number(r.cortisol_proxy).toFixed(1),
        ]),
        headStyles: { fillColor: [0, 180, 150], textColor: 255, fontSize: 9, fontStyle: 'bold' },
        bodyStyles: { fontSize: 8.5, textColor: [40, 50, 70] },
        alternateRowStyles: { fillColor: [245, 247, 252] },
        columnStyles: { 0: { cellWidth: 32 }, 1: { cellWidth: 18 }, 4: { cellWidth: 24 } },
        didParseCell: (data: any) => {
          if (data.section === 'body' && data.column.index === 4) {
            const lvl = String(data.cell.raw).toLowerCase()
            const [r, g, b] = levelColor(lvl)
            data.cell.styles.textColor = [r, g, b]
            data.cell.styles.fontStyle = 'bold'
          }
          if (data.section === 'body' && data.column.index === 1) {
            const score = Number(data.cell.raw)
            if (score > 70) data.cell.styles.textColor = [255, 107, 107]
            else if (score > 50) data.cell.styles.textColor = [245, 140, 30]
          }
        },
        margin: { left: 20, right: 20 },
      })

      // ── Clinical disclaimer footer ──────────────────────────────────────────
      const totalPages = doc.getNumberOfPages()
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i)
        doc.setFontSize(7.5)
        doc.setTextColor(160, 165, 175)
        doc.text(
          'This report is generated from wearable sensor data for informational purposes only. Consult a licensed dentist or physician for diagnosis and treatment.',
          20, 289, { maxWidth: pageW - 40 }
        )
        doc.text(`Page ${i} of ${totalPages}`, pageW - 20, 289, { align: 'right' })
      }

      doc.save(`nightguard_clinical_${days}days_${format(new Date(), 'yyyyMMdd')}.pdf`)
    } finally {
      setLoading(null)
    }
  }

  return { downloadCSV, downloadPDF, loading }
}
