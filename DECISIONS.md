# Decisions

Running log of judgement calls. Newest first.

## 2026-12-17: Workouts rebased onto main

- **Migration renumbered 005 → 007.** main already had 005 (custom_food) and 006 (ai_usage).
  The SQL is idempotent, so a database where the old 005 file was already run is unaffected.
- **Nav: Today · History · + · Train · Settings.** main's centred + needs two tabs on each side,
  so Profile left the nav. It opens from a row at the top of Settings, with a back link, and
  Settings stays highlighted while Profile is shown. This is the brief's own fallback, and it
  supersedes the "six tabs fit" note below.
- **Overlays use main's `Modal` / `Presence`** and deletes use `ConfirmDeleteButton`, per
  CLAUDE.md. The plan editor is a `Modal` too (main's Modal is already a bottom sheet).
- **Tests moved to Vitest** (`src/lib/__tests__/workouts.test.ts`). This supersedes the node:test
  note below, and the tsconfig test exclusion was dropped.
- The page-animation fix below was already on main; nothing extra was needed.

## 2026-12-15: Workouts scaffold (branch `feat/workouts`)

- **Scope.** Scaffolded the Train tab with three views: **Body** (fatigue map), **Log** (sessions by
  day) and **Plans** (workout designer). Still to do from `docs/briefs/block-1-workouts.md`: rest timer,
  exercise detail screen, workouts CSV export, "Copy today's summary" (`dailySummaryText`), README.
- **Tables follow the brief**, plus two additions for the body map and designer:
  - `exercise.primary_muscles` / `secondary_muscles` (`text[]`) next to the brief's coarse
    `muscle_group`. The body map needs finer regions (quads vs hamstrings) than Chest/Back/Legs.
  - `workout_template` with `exercises jsonb` (`[{exercise_id, sets, reps_min, reps_max, rest_seconds}]`)
    instead of a join table. A plan is always loaded and saved whole, and it stays one table to secure.
    `workout_session.template_id` links a session to the plan it came from (`on delete set null`).
- **17 muscle regions** (`MuscleId` in `src/types.ts`), drawn as an original schematic SVG
  (`BodyMap.tsx`), front + back. No new dependency.
- **Fatigue model** (`muscleFatigue` in `src/lib/workouts.ts`): each completed set adds stimulus
  (primary 1.0, secondary 0.5, scaled by RPE/8 when given, clamped 0.5–1.25), decaying as
  e^(−t/τ) with τ = recovery/3 (72 h big muscles, 48 h small). Level = remaining / 6 set-equivalents,
  clamped to 1. "Fresh" below 15%. This is a heuristic; tune the constants after real use.
- **Session time for fatigue** = `started_at`. Sessions logged on a past day get midday of that day,
  so they don't show up as fresh fatigue.
- **Finishing with calories** also inserts an `activity_log` row named after the session, so net
  calories stay food − activity_log. Food logging is unchanged.
- **Six tabs fit at 375 px** (checked in the browser), so Profile stays in the nav.
- **Global CSS fix:** `.page`'s entrance animation used `fill-mode: both`, which left a transform on
  `.page` and made it the containing block for `position: fixed` sheets and modals. They sized to the
  page instead of the viewport. Changed to `backwards`; the animation looks the same.
- **Tests:** `npm test` runs `node --test` with type stripping (no vitest). `workouts.ts` imports
  types only, so Node can load it directly. Test files are excluded from `tsc`.
