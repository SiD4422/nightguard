// ─── Database row types (mirrors Supabase schema) ───────────────────────────

export interface Profile {
  id: string
  user_id: string
  full_name: string
  date_of_birth: string | null
  dentist_name: string | null
  dentist_email: string | null
  device_id: string | null
  created_at: string
  updated_at: string
}

export interface SleepSession {
  id: string
  user_id: string
  started_at: string
  ended_at: string | null
  stress_score: number | null       // 1–100
  total_duration_min: number | null
  peak_adc: number | null
  peak_level: ClenchLevel | null
  episode_count: number | null
  created_at: string
}

export interface BruxismEvent {
  id: string
  session_id: string
  user_id: string
  recorded_at: string
  adc_value: number          // 0–4095 raw from ESP32
  force_level: ClenchLevel
  duration_ms: number | null
}

export interface NightlySummary {
  id: string
  user_id: string
  date: string                      // YYYY-MM-DD
  stress_score: number
  total_duration_min: number
  episode_count: number
  peak_adc: number
  peak_level: ClenchLevel
  cortisol_proxy: number            // 0–10 derived index
}

export interface ThresholdConfig {
  id: string
  user_id: string
  mild_threshold: number            // default 800
  moderate_threshold: number        // default 2000
  severe_threshold: number          // default 3200
  debounce_ms: number               // default 300
  updated_at: string
}

// ─── App-level types ──────────────────────────────────────────────────────────

export type ClenchLevel = 'idle' | 'mild' | 'moderate' | 'severe'

export interface LiveDataPoint {
  timestamp: number
  adc: number
  level: ClenchLevel
}

export interface TimelinePoint {
  time: string          // "HH:mm"
  adc: number
}

export interface WeeklyBar {
  label: string         // "Mon", "Tue" … or "W1" etc.
  score: number
}

export interface HourlyHeatCell {
  day: string
  hour: number          // 22–6 (sleep window)
  intensity: number     // 0–1
}

export interface ExportRow {
  date: string
  stress_score: number
  total_minutes: number
  episode_count: number
  peak_adc: number
  peak_level: ClenchLevel
  cortisol_proxy: number
}
