-- ─────────────────────────────────────────────────────────────────────────────
-- NightGuard — initial schema
-- Run via: supabase db reset  OR  paste into Supabase SQL editor
-- ─────────────────────────────────────────────────────────────────────────────

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ── profiles ─────────────────────────────────────────────────────────────────
create table profiles (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  full_name       text not null default '',
  date_of_birth   date,
  dentist_name    text,
  dentist_email   text,
  device_id       text,                         -- ESP32 device identifier
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique(user_id)
);

-- ── sleep_sessions ────────────────────────────────────────────────────────────
create table sleep_sessions (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  started_at          timestamptz not null,
  ended_at            timestamptz,
  stress_score        integer check (stress_score between 1 and 100),
  total_duration_min  integer,
  peak_adc            integer check (peak_adc between 0 and 4095),
  peak_level          text check (peak_level in ('idle','mild','moderate','severe')),
  episode_count       integer default 0,
  created_at          timestamptz not null default now()
);

-- ── bruxism_events ────────────────────────────────────────────────────────────
create table bruxism_events (
  id            uuid primary key default uuid_generate_v4(),
  session_id    uuid not null references sleep_sessions(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  recorded_at   timestamptz not null default now(),
  adc_value     integer not null check (adc_value between 0 and 4095),
  force_level   text not null check (force_level in ('idle','mild','moderate','severe')),
  duration_ms   integer
);

-- Index for timeline queries
create index idx_bruxism_events_session on bruxism_events(session_id, recorded_at);
create index idx_bruxism_events_user_time on bruxism_events(user_id, recorded_at desc);

-- ── nightly_summaries ─────────────────────────────────────────────────────────
create table nightly_summaries (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  date                date not null,
  stress_score        integer not null,
  total_duration_min  integer not null default 0,
  episode_count       integer not null default 0,
  peak_adc            integer not null default 0,
  peak_level          text not null default 'idle',
  cortisol_proxy      numeric(4,2) not null default 0,
  unique(user_id, date)
);

create index idx_nightly_summaries_user_date on nightly_summaries(user_id, date desc);

-- ── threshold_configs ─────────────────────────────────────────────────────────
create table threshold_configs (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  mild_threshold      integer not null default 800,
  moderate_threshold  integer not null default 2000,
  severe_threshold    integer not null default 3200,
  debounce_ms         integer not null default 300,
  updated_at          timestamptz not null default now(),
  unique(user_id)
);

-- ── Row Level Security ────────────────────────────────────────────────────────
alter table profiles           enable row level security;
alter table sleep_sessions     enable row level security;
alter table bruxism_events     enable row level security;
alter table nightly_summaries  enable row level security;
alter table threshold_configs  enable row level security;

-- Profiles: own row only
create policy "profiles_own" on profiles
  for all using (auth.uid() = user_id);

-- Sleep sessions: own rows
create policy "sessions_own" on sleep_sessions
  for all using (auth.uid() = user_id);

-- Bruxism events: own rows
create policy "events_own" on bruxism_events
  for all using (auth.uid() = user_id);

-- Nightly summaries: own rows
create policy "summaries_own" on nightly_summaries
  for all using (auth.uid() = user_id);

-- Threshold configs: own row
create policy "thresholds_own" on threshold_configs
  for all using (auth.uid() = user_id);

-- ── Realtime publication ──────────────────────────────────────────────────────
-- Allow realtime on bruxism_events for the live calibration view
alter publication supabase_realtime add table bruxism_events;

-- ── Trigger: auto-create profile on signup ────────────────────────────────────
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (user_id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));

  insert into threshold_configs (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- ── Seed nightly_summaries for development ────────────────────────────────────
-- (Remove in production; data will come from real sessions)
-- insert into nightly_summaries ...
