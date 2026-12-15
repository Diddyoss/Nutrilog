-- NutriLog schema — run this in the Supabase SQL editor.
-- Requires: Authentication → Sign In / Up → "Allow anonymous sign-ins" enabled.

create extension if not exists pgcrypto;

-- User profile (one row per user)
create table if not exists public.user_profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text,
  sex text check (sex in ('male', 'female')),
  age integer,
  height_cm numeric,
  weight_kg numeric,
  goal text check (goal in ('cutting', 'maintenance', 'bulking')),
  activity_level text check (activity_level in ('sedentary', 'light', 'moderate', 'very', 'athlete')),
  calorie_target integer,
  protein_target_g integer,
  carbs_target_g integer,
  fat_target_g integer,
  calorie_override integer,
  units text default 'metric' check (units in ('metric', 'imperial')),
  wake_time text default '07:00',
  sleep_time text default '23:00',
  created_at timestamptz default now(),
  unique (user_id)
);

-- Daily food log
create table if not exists public.food_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  meal text check (meal in ('breakfast', 'lunch', 'dinner', 'snacks')),
  food_name text not null,
  serving_size text,
  calories integer not null,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  source text check (source in ('scan', 'ai_photo', 'search', 'manual')),
  -- micronutrients (see migration 002)
  vitamin_a_mcg numeric default 0,
  vitamin_c_mg numeric default 0,
  vitamin_d_mcg numeric default 0,
  vitamin_e_mg numeric default 0,
  vitamin_k_mcg numeric default 0,
  vitamin_b6_mg numeric default 0,
  vitamin_b12_mcg numeric default 0,
  folate_mcg numeric default 0,
  calcium_mg numeric default 0,
  iron_mg numeric default 0,
  magnesium_mg numeric default 0,
  potassium_mg numeric default 0,
  zinc_mg numeric default 0,
  sodium_mg numeric default 0,
  saturated_fat_g numeric default 0,
  unsaturated_fat_g numeric default 0,
  trans_fat_g numeric default 0,
  fiber_g numeric default 0,
  omega_3_g numeric default 0,
  omega_6_g numeric default 0,
  monounsaturated_fat_g numeric default 0,
  polyunsaturated_fat_g numeric default 0,
  logged_at timestamptz default now()
);

create index if not exists food_log_user_date_idx on public.food_log (user_id, log_date);

-- Weight log
create table if not exists public.weight_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  weight_kg numeric not null,
  logged_at timestamptz default now()
);

create index if not exists weight_log_user_date_idx on public.weight_log (user_id, log_date);

-- Row Level Security: each user can only read/write their own rows.
alter table public.user_profile enable row level security;
alter table public.food_log enable row level security;
alter table public.weight_log enable row level security;

create policy "Users manage own profile" on public.user_profile
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own food log" on public.food_log
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own weight log" on public.weight_log
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Supplement log (vitamins/minerals that count toward the same daily totals)
create table if not exists public.supplement_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  supplement_name text not null,
  dose text,
  vitamin_a_mcg numeric default 0,
  vitamin_c_mg numeric default 0,
  vitamin_d_mcg numeric default 0,
  vitamin_e_mg numeric default 0,
  vitamin_k_mcg numeric default 0,
  vitamin_b6_mg numeric default 0,
  vitamin_b12_mcg numeric default 0,
  folate_mcg numeric default 0,
  calcium_mg numeric default 0,
  iron_mg numeric default 0,
  magnesium_mg numeric default 0,
  potassium_mg numeric default 0,
  zinc_mg numeric default 0,
  sodium_mg numeric default 0,
  omega_3_g numeric default 0,
  omega_6_g numeric default 0,
  monounsaturated_fat_g numeric default 0,
  polyunsaturated_fat_g numeric default 0,
  logged_at timestamptz default now()
);

create index if not exists supplement_log_user_date_idx on public.supplement_log (user_id, log_date);

alter table public.supplement_log enable row level security;

create policy "Users manage own supplement entries" on public.supplement_log
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Activity log (calories burned; deducted from the day's net calories)
create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  activity_name text not null,
  calories_burned integer not null,
  logged_at timestamptz default now()
);

create index if not exists activity_log_user_date_idx on public.activity_log (user_id, log_date);

alter table public.activity_log enable row level security;

create policy "Users manage own activity log" on public.activity_log
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Saved custom foods ("My Foods") — manually entered foods, re-loggable with one tap (see migration 005)
create table if not exists public.custom_food (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  food_name text not null,
  serving_size text,
  calories integer not null,
  protein_g numeric default 0,
  carbs_g numeric default 0,
  fat_g numeric default 0,
  vitamin_a_mcg numeric default 0,
  vitamin_c_mg numeric default 0,
  vitamin_d_mcg numeric default 0,
  vitamin_e_mg numeric default 0,
  vitamin_k_mcg numeric default 0,
  vitamin_b6_mg numeric default 0,
  vitamin_b12_mcg numeric default 0,
  folate_mcg numeric default 0,
  calcium_mg numeric default 0,
  iron_mg numeric default 0,
  magnesium_mg numeric default 0,
  potassium_mg numeric default 0,
  zinc_mg numeric default 0,
  sodium_mg numeric default 0,
  saturated_fat_g numeric default 0,
  unsaturated_fat_g numeric default 0,
  trans_fat_g numeric default 0,
  fiber_g numeric default 0,
  omega_3_g numeric default 0,
  omega_6_g numeric default 0,
  monounsaturated_fat_g numeric default 0,
  polyunsaturated_fat_g numeric default 0,
  use_count integer not null default 1,
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, food_name)
);

create index if not exists custom_food_user_last_used_idx
  on public.custom_food (user_id, last_used_at desc);

alter table public.custom_food enable row level security;

create policy "Users manage own custom foods" on public.custom_food
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- AI photo analysis usage — enforces a per-user daily limit (see migration 006)
create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'photo',
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_user_created_idx on public.ai_usage (user_id, created_at);

alter table public.ai_usage enable row level security;

-- Read and insert only: without update/delete a user can't erase usage to dodge the limit.
create policy "Users read own AI usage" on public.ai_usage
  for select to authenticated
  using (auth.uid() = user_id);

create policy "Users record own AI usage" on public.ai_usage
  for insert to authenticated
  with check (auth.uid() = user_id);

-- Workouts (migration 007): exercise library, designed workouts, sessions and sets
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
