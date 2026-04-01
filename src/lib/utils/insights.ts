// src/lib/utils/insights.ts
import type { NightlySummary } from '@/types'
import { format, getDay } from 'date-fns'

const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']

export function generateInsights(summaries: NightlySummary[]) {
  const insights: { icon: string; title: string; body: string }[] = []

  if (!summaries.length) {
    return [
      { icon: '🦷', title: 'No data yet', body: 'Start wearing your NightGuard mouthpiece to generate insights.' },
      { icon: '📊', title: 'Getting started', body: 'After 7 nights of data, NightGuard will detect weekly patterns and stress triggers.' },
    ]
  }

  // Average score
  const avgScore = Math.round(summaries.reduce((s, r) => s + r.stress_score, 0) / summaries.length)

  // Day-of-week averages
  const dayTotals: Record<number, { sum: number; count: number }> = {}
  summaries.forEach(s => {
    const day = getDay(new Date(s.date))
    if (!dayTotals[day]) dayTotals[day] = { sum: 0, count: 0 }
    dayTotals[day].sum += s.stress_score
    dayTotals[day].count += 1
  })
  const dayAverages = Object.entries(dayTotals).map(([day, { sum, count }]) => ({
    day: parseInt(day), avg: Math.round(sum / count),
  })).sort((a, b) => b.avg - a.avg)

  if (dayAverages.length >= 2) {
    const worst = dayAverages[0]
    const best = dayAverages[dayAverages.length - 1]
    const pctHigher = Math.round(((worst.avg - best.avg) / best.avg) * 100)
    insights.push({
      icon: '📅',
      title: `${DAY_NAMES[worst.day]} pattern`,
      body: `Your grinding is ${pctHigher}% higher on ${DAY_NAMES[worst.day]} nights vs ${DAY_NAMES[best.day]} nights (${worst.avg} vs ${best.avg} score).`,
    })
  }

  // Trend: last 7 vs prior 7
  if (summaries.length >= 14) {
    const recent = summaries.slice(0, 7).reduce((s, r) => s + r.stress_score, 0) / 7
    const prior  = summaries.slice(7,14).reduce((s, r) => s + r.stress_score, 0) / 7
    const delta  = Math.round(recent - prior)
    insights.push({
      icon: delta > 0 ? '⚠️' : '✅',
      title: `Weekly trend`,
      body: delta > 0
        ? `Your 7-day average is up ${delta} points. Consider stress reduction techniques before bed.`
        : `Good news — your average dropped ${Math.abs(delta)} points this week. Keep it up.`,
    })
  }

  // Peak level frequency
  const severeNights = summaries.filter(s => s.peak_level === 'severe').length
  if (severeNights > 0) {
    insights.push({
      icon: '🔴',
      title: 'Severe episodes',
      body: `${severeNights} of your last ${summaries.length} nights had at least one severe clench event. Consult your dentist if this persists.`,
    })
  } else {
    insights.push({
      icon: '✅',
      title: 'No severe episodes',
      body: `No severe clench events in your last ${summaries.length} nights. Your force levels are staying in the mild-to-moderate range.`,
    })
  }

  // Average duration insight
  const avgDuration = Math.round(summaries.reduce((s, r) => s + r.total_duration_min, 0) / summaries.length)
  insights.push({
    icon: '⏱️',
    title: 'Average duration',
    body: `You spend about ${avgDuration} min/night grinding. A 30-min night splint adaptation period is normal for new device users.`,
  })

  return insights.slice(0, 4)
}
