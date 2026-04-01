// src/app/api/ws-bridge/route.ts
// This Route Handler receives POST requests from the ESP32 firmware
// and writes bruxism events into Supabase.
//
// ESP32 sends:  POST /api/ws-bridge
//               { "device_id": "NG-ESP32-XXXX", "adc": 2450, "duration_ms": 120 }
//
// The route looks up the user by device_id, classifies the force level
// using their saved thresholds, and inserts a bruxism_event row.
// Supabase Realtime then broadcasts it to the /live page automatically.

import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

// Service role key — never expose to the browser, only in API routes
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

type Payload = { device_id: string; adc: number; duration_ms?: number }

function classify(adc: number, mild: number, moderate: number, severe: number): string {
  if (adc < mild) return 'idle'
  if (adc < moderate) return 'mild'
  if (adc < severe) return 'moderate'
  return 'severe'
}

export async function POST(req: NextRequest) {
  // Optional: validate a shared secret header from the ESP32
  const secret = req.headers.get('x-device-secret')
  if (process.env.DEVICE_SECRET && secret !== process.env.DEVICE_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let payload: Payload
  try {
    payload = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { device_id, adc, duration_ms } = payload
  if (!device_id || typeof adc !== 'number') {
    return NextResponse.json({ error: 'Missing device_id or adc' }, { status: 400 })
  }

  // Look up which user owns this device
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('user_id')
    .eq('device_id', device_id)
    .single()

  if (!profile) {
    return NextResponse.json({ error: 'Device not registered' }, { status: 404 })
  }

  const userId = profile.user_id

  // Get or create active session (started today)
  const today = new Date().toISOString().split('T')[0]
  let { data: activeSession } = await supabaseAdmin
    .from('sleep_sessions')
    .select('id')
    .eq('user_id', userId)
    .gte('started_at', today)
    .is('ended_at', null)
    .order('started_at', { ascending: false })
    .limit(1)
    .single()

  if (!activeSession) {
    const { data: newSession } = await supabaseAdmin
      .from('sleep_sessions')
      .insert({ user_id: userId, started_at: new Date().toISOString() })
      .select('id')
      .single()
    activeSession = newSession
  }

  if (!activeSession) {
    return NextResponse.json({ error: 'Could not create session' }, { status: 500 })
  }

  // Get user thresholds
  const { data: cfg } = await supabaseAdmin
    .from('threshold_configs')
    .select('mild_threshold, moderate_threshold, severe_threshold')
    .eq('user_id', userId)
    .single()

  const mild     = cfg?.mild_threshold     ?? 800
  const moderate = cfg?.moderate_threshold ?? 2000
  const severe   = cfg?.severe_threshold   ?? 3200

  const forceLevel = classify(adc, mild, moderate, severe)

  // Insert event (triggers Realtime broadcast automatically)
  const { error } = await supabaseAdmin.from('bruxism_events').insert({
    session_id: activeSession.id,
    user_id: userId,
    adc_value: adc,
    force_level: forceLevel,
    duration_ms: duration_ms ?? null,
    recorded_at: new Date().toISOString(),
  })

  if (error) {
    console.error('Insert error:', error)
    return NextResponse.json({ error: 'DB insert failed' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, level: forceLevel }, { status: 200 })
}
