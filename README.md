# NightGuard — Dental Bruxism Monitor

A full-stack Next.js 14 app for tracking bruxism (jaw clenching/teeth grinding) using an ESP32 force-sensor mouthguard.

## Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router) |
| Database | Supabase (Postgres) |
| Auth | Supabase Auth (email/password) |
| Realtime | Supabase Realtime (Postgres changes) |
| Charts | Recharts |
| PDF export | jsPDF + jspdf-autotable |
| Styling | Tailwind CSS + CSS variables |
| Hardware | ESP32 + FSR 402 force sensor |

## Project structure

```
nightguard/
├── src/
│   ├── app/
│   │   ├── (app)/                   ← Protected app pages
│   │   │   ├── layout.tsx           ← Sidebar shell + auth gate
│   │   │   ├── dashboard/           ← Nightly sleep report
│   │   │   ├── analytics/           ← Weekly/monthly trends
│   │   │   ├── live/                ← Real-time ESP32 stream
│   │   │   ├── export/              ← CSV + PDF download
│   │   │   └── profile/             ← User settings + device pairing
│   │   ├── auth/
│   │   │   ├── login/
│   │   │   ├── signup/
│   │   │   └── callback/            ← Email confirmation redirect
│   │   ├── api/
│   │   │   ├── ws-bridge/           ← ESP32 → Supabase ingest
│   │   │   └── sessions/close/      ← Compute nightly summary
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── layout/Sidebar.tsx
│   │   ├── ui/                      ← ScoreRing, MetricCard, InsightCard
│   │   └── charts/TimelineChart.tsx
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts            ← Browser singleton
│   │   │   └── server.ts            ← Server Components + Route Handlers
│   │   └── utils/insights.ts        ← Pattern analysis logic
│   ├── types/index.ts
│   └── middleware.ts                ← Auth route protection
├── supabase/
│   └── migrations/001_initial_schema.sql
├── nightguard_esp32.ino             ← Arduino firmware
└── .env.local.example
```

## Quick start

### 1. Clone and install

```bash
git clone https://github.com/you/nightguard
cd nightguard
npm install
```

### 2. Set up Supabase

1. Create a free project at [supabase.com](https://supabase.com)
2. Go to **SQL editor** → paste the contents of `supabase/migrations/001_initial_schema.sql` → Run
3. Copy your project URL and keys from **Settings → API**

### 3. Configure environment variables

```bash
cp .env.local.example .env.local
# Fill in your Supabase URL, anon key, and service role key
```

### 4. Run locally

```bash
npm run dev
# Open http://localhost:3000
```

### 5. Flash the ESP32

1. Open `nightguard_esp32.ino` in Arduino IDE
2. Install **ArduinoJson** via Library Manager
3. Set your WiFi credentials, API URL (ngrok for local dev), device secret, and device ID
4. Flash to your ESP32
5. In the app, go to **Profile** and enter the same device ID to pair it

## Data flow

```
FSR sensor → ESP32 ADC
     ↓
ESP32 POST /api/ws-bridge
     ↓ (service role key)
Supabase bruxism_events INSERT
     ↓ (Supabase Realtime)
/live page receives live update
     ↓ (morning, POST /api/sessions/close)
nightly_summaries row upserted
     ↓
/dashboard reads latest summary
```

## ESP32 hardware wiring

```
3.3V ──┬── FSR 402 ──── GPIO36 (ADC)
       │                     │
       └──────────── 10kΩ ───┴── GND

Optional haptic:
GPIO4 ── NPN transistor base → motor → 3.3V
```

## Deploying to Vercel

```bash
npm install -g vercel
vercel
# Add environment variables in Vercel dashboard
# Point NEXT_PUBLIC_APP_URL to your production URL
# Update ESP32 firmware API_URL to production URL
```

## Generating TypeScript types from Supabase

```bash
npm run db:types   # writes src/types/supabase.ts
```

## Roadmap

- [ ] Push notifications (PWA) when severe episode detected
- [ ] Doctor dashboard — read-only link to share with dentist
- [ ] Sleep stage correlation via accelerometer on ESP32
- [ ] Nightly session auto-close via cron (Vercel scheduled function)
- [ ] Trend email digest (weekly summary to patient's email)
- [ ] Mobile app (React Native + Expo) using same Supabase backend
