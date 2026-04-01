-- supabase/migrations/002_views_and_functions.sql
-- Run after 001_initial_schema.sql

-- ── Hourly bruxism aggregation view (powers the heatmap) ─────────────────────
create or replace view hourly_bruxism_summary as
select
  user_id,
  date_trunc('hour', recorded_at)              as hour_bucket,
  extract(dow from recorded_at)::int           as day_of_week,    -- 0=Sun … 6=Sat
  extract(hour from recorded_at)::int          as hour_of_day,    -- 0–23
  count(*)                                     as event_count,
  avg(adc_value)::int                          as avg_adc,
  max(adc_value)                               as peak_adc,
  sum(coalesce(duration_ms, 0))::int           as total_ms
from bruxism_events
where force_level != 'idle'
group by user_id, hour_bucket, day_of_week, hour_of_day;

-- RLS: users see only their own rows
create or replace function auth_uid_match()
returns boolean language sql security definer as $$
  select auth.uid() = user_id
$$;

-- ── Function: compute and upsert nightly summary ──────────────────────────────
-- Called from /api/sessions/close, but also available as a direct RPC
create or replace function compute_nightly_summary(p_session_id uuid, p_user_id uuid)
returns json language plpgsql security definer as $$
declare
  v_date          date;
  v_total_ms      bigint;
  v_episodes      int;
  v_peak_adc      int;
  v_peak_level    text;
  v_stress_score  int;
  v_cortisol      numeric(4,2);
begin
  select
    date_trunc('day', min(recorded_at))::date,
    sum(coalesce(duration_ms, 0)),
    count(*) filter (where force_level != 'idle'),
    max(adc_value)
  into v_date, v_total_ms, v_episodes, v_peak_adc
  from bruxism_events
  where session_id = p_session_id and user_id = p_user_id;

  if v_peak_adc is null then
    return json_build_object('ok', false, 'reason', 'no events');
  end if;

  v_peak_level := case
    when v_peak_adc >= 3200 then 'severe'
    when v_peak_adc >= 2000 then 'moderate'
    when v_peak_adc >= 800  then 'mild'
    else 'idle'
  end;

  -- Stress score: frequency (50%) + peak intensity (50%)
  v_stress_score := greatest(1, least(100,
    round( least(1.0, v_episodes::float / 20) * 50
         + (v_peak_adc::float / 4095)         * 50 )
  ));

  v_cortisol := round((v_stress_score::numeric / 100) * 10, 2);

  -- Upsert summary
  insert into nightly_summaries
    (user_id, date, stress_score, total_duration_min, episode_count, peak_adc, peak_level, cortisol_proxy)
  values
    (p_user_id, v_date, v_stress_score, round(v_total_ms / 60000.0), v_episodes, v_peak_adc, v_peak_level, v_cortisol)
  on conflict (user_id, date) do update set
    stress_score       = excluded.stress_score,
    total_duration_min = excluded.total_duration_min,
    episode_count      = excluded.episode_count,
    peak_adc           = excluded.peak_adc,
    peak_level         = excluded.peak_level,
    cortisol_proxy     = excluded.cortisol_proxy;

  -- Update session
  update sleep_sessions set
    stress_score       = v_stress_score,
    total_duration_min = round(v_total_ms / 60000.0),
    peak_adc           = v_peak_adc,
    peak_level         = v_peak_level,
    episode_count      = v_episodes,
    ended_at           = coalesce(ended_at, now())
  where id = p_session_id;

  return json_build_object('ok', true, 'stress_score', v_stress_score, 'cortisol_proxy', v_cortisol);
end;
$$;
