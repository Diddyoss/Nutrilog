# NutriLog — Project Guide

Personal nutrition and training tracker, used by me and a few friends: food logging (barcode
scan, AI photo analysis incl. several photos at once, text search, manual entry, and a personal
"My Foods" library for re-logging), micronutrient/fatty-acid tracking, supplements, activity
(calories burned; net = food − burned), weight trends, BMR/TDEE targets that update when
weight is logged, CSV export, and **workouts** (Train tab: muscle-fatigue body map, session
logging, designed workout plans). (The AI coach was removed in October 2026.)

**Direction (Dec 2026):** NutriLog is the ONE app for food + workouts, so all my data lives in
my own Supabase. StrongSplit (`~/Workoutlog`) is retired; the Telegram bot (`~/telegram-bot`)
is parked. Work through the Roadmap below; don't start anything outside it without asking.

**Live on Vercel for daily personal use. `main` is production — every push deploys.**
Agent sessions have no Supabase/Vercel/OpenRouter dashboard credentials: anything
requiring a dashboard must be written up as numbered steps for a human (see Ops runbook).

## Project map

```
api/                    Vercel serverless functions (the ONLY place secrets are used)
  analyze-food.ts       POST photo → OpenRouter vision model → nutrition JSON (max_tokens 750).
                        Requires the caller's Supabase session + a per-user daily cap
                        (AI_DAILY_LIMIT, counted in ai_usage) — it spends paid credits
  search-food.ts        GET barcode/text → OpenFoodFacts proxy + unit normalization
  __tests__/            Endpoint tests (excluded from deploys via .vercelignore)
src/
  App.tsx               App shell. NO router — manual tab state (useState<Tab>)
  types.ts              Central types. Row types mirror DB columns 1:1 — change with schema
  pages/                Today, History, Train, Settings, Profile (opened from Settings), Onboarding
                        Train = Body (fatigue map) / Log (sessions by day) / Plans (designer)
  components/           Presentational/interactive components. Shared primitives:
                        Modal (bottom-sheet dialog: scroll-lock, Escape, exit animation),
                        Presence (keeps an overlay mounted through its exit), Portal
                        (anything position:fixed renders under <body>), ConfirmDeleteButton.
                        BodyMap = front/back muscle SVG shaded by fatigue or planned load
  hooks/                ALL Supabase data access lives here (useDailyLog = shared per-day
                        CRUD behind useFoodLog/useSupplementLog/useActivityLog; useProfile,
                        useWeightLog, useCustomFoods, useWorkouts) — UI never queries directly — plus UI
                        interaction hooks (usePresence, useDragDismiss, useMountAnimation,
                        useScrollLock, useEscapeKey, useConfirmTap)
  lib/
    supabase.ts         Client + ensureSession() (anonymous sign-in on first launch)
    api.ts              ONLY client for /api/* (analyze-food, search-food); coerces every
                        LLM/upstream field
    db.ts               Graceful-degradation helpers (missing column/table detection)
    calculations.ts     BMR (Mifflin-St Jeor), TDEE, goal adjustments, macro splits
    nutrientReference.ts Nutrient key registry (ALL_NUTRIENT_KEYS) + display groups
    stats.ts            Daily intake/burn series and weekly summaries (History)
    trends.ts           Chart periods (1W/1M/3M/All) + weekly aggregation
    export.ts           CSV export ranges, filenames, RFC 4180 escaping
    workouts.ts         Pure workout maths: volume, e1RM/PRs, muscle fatigue model, plan load,
                        planned sets. muscles.ts = 17 muscle regions; exerciseLibrary.ts = starter list
    customFoods.ts, photoBatch.ts, serving.ts, meals.ts   My Foods rules, multi-photo
                        batching, serving parsing, meal constants
    haptics.ts, motion.ts   Vibration patterns (no-op where unsupported) + reduced-motion
    date.ts, units.ts, image.ts   Date keys, metric/imperial, photo compression
supabase/
  schema.sql            CANONICAL full schema snapshot (see Database rules below)
  migrations/           Incremental migrations 002–007 (001 never existed)
```

Layering rules (enforced by convention, keep them):
- UI components → hooks → Supabase. No component queries Supabase directly.
- Client → serverless only via `src/lib/api.ts`.
- Overlays: conditional renders go through `<Presence show=…>` and dialogs use `<Modal>`, so
  every close path animates and scroll-lock/Escape come for free. Don't hand-roll overlays.
- `src/types.ts` mirrors the DB; any schema change updates it in the same commit.

## Commands

| Command | What it does | Caveats |
|---|---|---|
| `npm run dev` | Vite dev server, frontend only | **`/api/*` is NOT served** — scan/photo/search fail. No Vite proxy exists. |
| `npx vercel dev` | Full stack incl. serverless functions | Needs `OPENROUTER_API_KEY` in `.env` |
| `npm run build` | `tsc && vite build` | Typecheck gates the build — **but only `src/`** (see warning) |
| `npm run preview` | Serve the built bundle | Frontend only, same `/api` caveat |
| `npm test` | `vitest run` — unit tests for `src/lib/*` and `api/*` | Also runs in CI on every push. `test:watch` / `test:coverage` also exist. No lint script yet. |
| `npm run typecheck` | All three tsconfigs: `src/` + `api/` + `vite.config.ts` | This, not `npm run build`, is the full typecheck. Runs in CI. |

**Testing:** Vitest (Vite is already the toolchain — the `test` block lives in
`vite.config.ts`, typed via `vitest/config`). Tests live in `__tests__/` beside their
source: `src/lib/__tests__/*.test.ts` (one per lib module) and `api/__tests__/`. **Adoption ratchet:** every bug fix gets a regression
test (written to fail on the pre-fix code); every new pure function in `src/lib/` gets
tests added with it. No numeric coverage target — the ratchet is the policy.

**Typecheck coverage:** the base `tsconfig.json` covers only `src/`; `tsconfig.api.json`
(serverless functions) and `tsconfig.node.json` (`vite.config.ts`) cover the rest.
`npm run typecheck` runs all three and is enforced by CI (`.github/workflows/ci.yml`:
typecheck → build → test on every push; PRs to `main` also run it). Note that CI on a
direct push to `main` is advisory-after-the-fact — the Vercel deploy races the check;
the real gate would be branch protection requiring the check on PRs.

## Environment contract

| Var | Side | Required | Default / notes |
|---|---|---|---|
| `VITE_SUPABASE_URL` | client (bundled) | yes | Safe to expose only because of RLS |
| `VITE_SUPABASE_ANON_KEY` | client (bundled) | yes | Same |
| `OPENROUTER_API_KEY` | server only | yes | Used by `analyze-food` |
| `OPENROUTER_MODEL` | server only | no | Vision model for photo analysis; default `google/gemini-3-flash-preview` |
| `AI_DAILY_LIMIT` | server only | no | Photo analyses per user per rolling 24h; default `30` |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | server only | no | analyze-food's session check; falls back to the `VITE_` pair. Refuses requests if neither is set |
| `VERCEL_URL` | server, auto | — | Set by Vercel; used for HTTP-Referer |

Rules:
- A server-side var must **never** gain a `VITE_` prefix — `VITE_*` is bundled into the
  client and public. This is the whole reason `/api` exists.
- This table is the authoritative env list; `.env.example` mirrors it.
- `src/lib/supabase.ts` falls back to `http://localhost:54321` / `'missing-key'` when
  unset — misconfiguration fails at **runtime**, not build time.

## Database — read before touching schema

Eleven tables, all with RLS + owner policy + `user_id uuid not null default auth.uid()`:
`user_profile`, `food_log`, `weight_log`, `supplement_log`, `activity_log`, `custom_food`
(My Foods, migration 005), `ai_usage` (photo-analysis counter, migration 006), and the
workout tables from migration 007: `exercise` (per-user library with primary/secondary
muscles), `workout_template` (designed plans, exercises as jsonb), `workout_session`,
`workout_set`. Finishing a workout with calories also writes an `activity_log` row, so net
calories stay food − activity_log.
`food_log`/`supplement_log` carry ~20 micronutrient/fatty-acid columns each.
Production databases created before October 2026 also still hold an orphaned
`coach_log` table from the removed coach; nothing reads it, and schema.sql no longer
creates it.

Hard rules (skill: `database-schema-evolution`):
1. `supabase/schema.sql` is the **canonical snapshot**. Any migration must update it in
   the same commit so a fresh install from schema.sql alone reaches the same end state.
2. `supabase/migrations/` is incremental and partial: **001 never existed** (baseline =
   schema.sql). Numbering continues from 008.
3. Migrations are **applied by a human pasting SQL into the Supabase dashboard SQL
   editor** — there is no runner, no Supabase CLI config. Therefore every migration must
   be idempotent (`create table if not exists`, `add column if not exists`) and safe to
   re-run, and any change that includes one must end with explicit human steps.
4. Every new table: `enable row level security` + one `for all to authenticated` policy
   with BOTH `using` and `with check` on `auth.uid() = user_id`, and `user_id` defaulting
   to `auth.uid()` server-side. A table without a policy is invisible to the app, not open.
5. **Degradation contract:** deployed clients may run against a DB whose migration hasn't
   been applied yet. `src/lib/db.ts` detects missing columns (PGRST204 / "schema cache")
   and missing tables (42P01 / PGRST205); write hooks retry with nutrient fields stripped
   and toast a migration notice. New nutrient columns MUST be added to `ALL_NUTRIENT_KEYS`
   in `src/lib/nutrientReference.ts` or stripping (and micro coercion in `lib/api.ts`)
   won't know about them.

## Ops runbook (human steps — sessions have no dashboard access)

- **Deploy:** push to `main`; Vercel auto-builds and deploys (framework preset: Vite).
  There is no staging environment. Verify locally before pushing (skill:
  `verification-before-done`).
- **Apply a migration:** (human) Supabase dashboard → SQL Editor → paste the migration
  file → Run → then verify in the app that the migration notice toast stops appearing.
- **Change/add an env var:** (human) Vercel dashboard → Project → Settings → Environment
  Variables → add/edit → **redeploy** (env changes don't apply to existing deployments).
  Update `.env.example` and the table above in the same PR.
- **Fresh Supabase project:** run `supabase/schema.sql` in the SQL editor (NOT the
  migrations — schema.sql is the complete baseline), then enable
  Authentication → Sign In / Up → **Allow anonymous sign-ins**.
- **Health check without credentials:** `curl -s https://<prod-domain>/api/search-food?query=apple`
  should return JSON results; `curl -s -X POST https://<prod-domain>/api/analyze-food`
  should return a 400 "No image provided" (proves the function is up, spends nothing).
  The SPA loading = frontend fine.
- **Cost monitoring:** (human) OpenRouter dashboard → usage. In-app: `ai_usage` holds one
  row per photo analysed, queryable via the app's own Supabase access.

## Conventions

- **TypeScript strict**, no `any`. `tsconfig` is strict; keep it that way.
- **Commits:** imperative capitalized subject (≤ ~65 chars), descriptive multi-line body
  explaining why. Linear history, no merge commits. Direct-to-main is the current norm
  for verified small changes; branch for risky/schema/security work (skill:
  `git-workflow-hygiene`).
- **Health data stays in-app:** Apple Watch / Apple Health data never leaves this app — not to
  Grok bots, not in exports. Anything sent to an AI model or bot is a minimised summary
  (totals, not raw rows).
- **Never trust LLM output:** every field from `/api/analyze-food` and search results is
  coerced (`toNum`, string checks) in `src/lib/api.ts`. Keep that pattern for new fields.
- **Cost caps are deliberate:** `max_tokens: 750` and the per-user `AI_DAILY_LIMIT` on
  analyze-food. Preserve or consciously re-decide them when editing it (skills:
  `llm-feature-engineering`, `security-audit`).
- **Motion respects reduced motion:** CSS motion is cancelled globally by the
  reduced-motion media query; JS-driven motion must check `prefersReducedMotion()`.
- **Errors to users are friendly strings**, upstream detail is truncated (`slice(0, 300)`
  / `slice(0, 600)`) — never pass raw upstream bodies through.

## Known gaps (each has a skill that fixes it)

| Gap | Fix with |
|---|---|
| Every `src/lib/*` module and `api/analyze-food` are tested; `src/hooks/`, `src/components/`, `src/pages/`, `api/search-food` are not | `test-harness-bootstrap` (hooks/components are Tier 4 — extract pure logic first) |
| No lint/format config — the next CI rung (CI itself is green) | `ci-and-quality-tooling` step 6 |
| CI on direct pushes to `main` is advisory (deploy races the check); no branch protection | human decision — see the CI note in Commands |
| Orphaned `coach_log` table in pre-October production DBs | `database-schema-evolution` (an 008 `drop table if exists` once its rows are no longer wanted — human decision) |

## Skill index — when to reach for what

| Situation | Skill |
|---|---|
| First session / unfamiliar area of the code | `codebase-orientation` |
| Bug, error, regression, "why does this fail" | `systematic-debugging` |
| New user-facing feature spanning layers | `vertical-feature-implementation` |
| About to say "done" / commit any change | `verification-before-done` |
| Adding the first tests / deciding what to test | `test-harness-bootstrap` |
| Adding CI, lint, format, typecheck coverage | `ci-and-quality-tooling` |
| Any schema/migration/RLS change | `database-schema-evolution` |
| New/changed serverless endpoint | `serverless-api-design` |
| Prompt, model choice, LLM cost/output issues | `llm-feature-engineering` |
| Reviewing a diff (incl. your own before commit) | `code-review-standards` |
| Auth/secrets/RLS/user-data change, "is this secure" | `security-audit` |
| Committing, branching, PRs | `git-workflow-hygiene` |
| "What should I build next", triage, roadmap | `prioritization-and-roadmapping` |
| Multi-user, real accounts, launch readiness | `productionize-personal-app` |
| Adding/editing skills or this file | `skill-library-maintenance` |

**Delegation:** `.claude/agents/skill-executor.md` defines a Sonnet-class subagent that
executes one task by following a named skill literally and reporting `verified:/NOT
verified:` evidence — use it to fan out well-scoped work (tests, CI, debugging, endpoints)
cheaply. Validated live in `docs/SKILL-VALIDATION.md`.

Architecture narrative, data-flow walkthroughs, and roadmap context: `docs/ARCHITECTURE.md`.

## Roadmap (Dec 2026)

| Block | What | Status |
| --- | --- | --- |
| 1 | Workout logging. Brief: `docs/briefs/block-1-workouts.md`; decisions: `DECISIONS.md` | **In progress.** Done: migration 007, Train tab (fatigue body map, session logging with PR badges, plan designer), `workouts.ts` + tests. Left: rest timer, exercise detail screen, workouts CSV export, "copy today's summary" |
| 2 | Grok bridge OUT: Vercel cron posts a daily summary (food totals + workouts only) to my Grok Bot routines' webhook URLs, replacing the manual CSV/texting | Planned |
| 3 | Grok bridge IN + audit: `api/agent-inbox` with one key per bot; bot writes land as *pending* and I approve them in the app; every inbound/outbound call and every AI call logged (what, to whom, when, result); monthly AI budget cap | Planned |
| Later | Apple Watch → `api/health-import` via iOS Shortcuts, stays in-app only | On hold (my choice) |
