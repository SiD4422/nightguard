// src/lib/utils/scoring.ts
// Single source of truth for all scoring and classification logic.
// Used by /api/sessions/close and client-side displays.

import type { ClenchLevel } from '@/types'

/** Classify a raw 12-bit ADC value into a force level. */
export function classifyADC(
  adc: number,
  mildThreshold = 800,
  moderateThreshold = 2000,
  severeThreshold = 3200
): ClenchLevel {
  if (adc < mildThreshold)     return 'idle'
  if (adc < moderateThreshold) return 'mild'
  if (adc < severeThreshold)   return 'moderate'
  return 'severe'
}

/** Compute a 1–100 stress score from episode frequency and peak ADC. */
export function computeStressScore(episodeCount: number, peakADC: number): number {
  const freqFactor = Math.min(1, episodeCount / 20)   // saturates at 20 episodes
  const peakFactor = Math.min(1, peakADC / 4095)
  const raw = freqFactor * 50 + peakFactor * 50
  return Math.max(1, Math.min(100, Math.round(raw)))
}

/** Derive a cortisol proxy index (0–10) from the stress score. */
export function computeCortisolProxy(stressScore: number): number {
  return parseFloat(((stressScore / 100) * 10).toFixed(2))
}

/** Human-readable label for a ClenchLevel. */
export function levelLabel(level: ClenchLevel): string {
  return level.charAt(0).toUpperCase() + level.slice(1)
}

/** Tailwind / CSS-var color for a ClenchLevel. */
export function levelColor(level: ClenchLevel): string {
  const map: Record<ClenchLevel, string> = {
    idle:     'var(--teal)',
    mild:     'var(--green)',
    moderate: 'var(--amber)',
    severe:   'var(--coral)',
  }
  return map[level]
}

/** Tailwind / CSS-var dim background for a ClenchLevel badge. */
export function levelDimColor(level: ClenchLevel): string {
  const map: Record<ClenchLevel, string> = {
    idle:     'var(--teal-dim)',
    mild:     'var(--green-dim)',
    moderate: 'var(--amber-dim)',
    severe:   'var(--coral-dim)',
  }
  return map[level]
}

/** Score description text shown in the dashboard hero. */
export function scoreDescription(score: number): { label: string; color: string } {
  if (score > 70) return { label: 'High sleep stress',      color: 'var(--coral)' }
  if (score > 45) return { label: 'Moderate sleep stress',  color: 'var(--amber)' }
  return            { label: 'Low sleep stress',            color: 'var(--green)' }
}
