-- Migration 007 — workouts: exercise library, designed workouts (templates), sessions and sets.
-- Run in Supabase → SQL Editor → New Query → Run. Safe to re-run.

-- Exercise library (per user). primary/secondary_muscles drive the body map and fatigue.
create table if not exists public.exercise (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  muscle_group text not null,
  equipment text not null default 'Other',
  primary_muscles text[] not null default '{}',
  secondary_muscles text[] not null default '{}',
  created_at timestamptz default now()
);

create unique index if not exists exercise_user_name_idx on public.exercise (user_id, lower(name));

-- Designed workouts. exercises = [{ exercise_id, sets, reps_min, reps_max, rest_seconds }]
create table if not exists public.workout_template (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  notes text,
  exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists workout_template_user_idx on public.workout_template (user_id);

-- One gym visit.
create table if not exists public.workout_session (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  name text not null,
  template_id uuid references public.workout_template (id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  notes text,
  calories_burned integer
);

create index if not exists workout_session_user_date_idx on public.workout_session (user_id, log_date);

-- One set inside a session.
create table if not exists public.workout_set (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null references public.workout_session (id) on delete cascade,
  exercise_id uuid not null references public.exercise (id) on delete cascade,
  set_number integer not null,
  weight_kg numeric not null default 0,
  reps integer not null default 0,
  rpe numeric check (rpe is null or (rpe >= 1 and rpe <= 10)),
  completed boolean not null default true,
  created_at timestamptz default now()
);

create index if not exists workout_set_session_idx on public.workout_set (session_id);

alter table public.exercise enable row level security;
alter table public.workout_template enable row level security;
alter table public.workout_session enable row level security;
alter table public.workout_set enable row level security;

drop policy if exists "Users manage own exercises" on public.exercise;
create policy "Users manage own exercises" on public.exercise
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own workout templates" on public.workout_template;
create policy "Users manage own workout templates" on public.workout_template
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own workout sessions" on public.workout_session;
create policy "Users manage own workout sessions" on public.workout_session
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own workout sets" on public.workout_set;
create policy "Users manage own workout sets" on public.workout_set
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
