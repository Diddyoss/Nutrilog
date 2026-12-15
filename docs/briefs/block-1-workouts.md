# Block 1 brief: workout logging in NutriLog

CONTEXT
- Lucas is a polytechnic student in Singapore. NutriLog (this repo) is his live nutrition app:
  Vite + React 18 + TypeScript, Supabase (Postgres, anonymous auth, RLS), Vercel serverless
  functions in api/, OpenRouter for AI. Read CLAUDE.md first.
- Dec 2026 decision: NutriLog becomes the ONE app for food + workouts, so all his data lives in his
  own Supabase. StrongSplit (~/Workoutlog, localStorage only) is being retired; the Telegram bot is parked.
- Today he exports a food CSV daily for a Grok nutrition bot and texts progress to a Grok trainer bot.
  A later block automates that; this block only has to make workout data exist and be exportable.
- Budget: no AI calls in this block, so $0 API cost. Size: 1–2 focused morning sessions.

TASK
1. Migration supabase/migrations/005_add_workouts.sql (also append to supabase/schema.sql):
   - exercise: id uuid pk, user_id (default auth.uid(), fk auth.users on delete cascade), name text,
     muscle_group text, equipment text, created_at; unique per user on lower(name).
   - workout_session: id, user_id, log_date date, name text (e.g. "Push"), started_at, ended_at null,
     notes text null, calories_burned int null.
   - workout_set: id, user_id, session_id fk workout_session on delete cascade, exercise_id fk exercise,
     set_number int, weight_kg numeric, reps int, rpe numeric null (1–10), completed bool default true, created_at.
   - RLS on all three with "for all to authenticated using/with check auth.uid() = user_id",
     same style as activity_log. Index (user_id, log_date) on sessions, (session_id) on sets.
2. Starter exercises: if the user has zero exercises, insert a starter list client-side. Take the
   names/muscle groups/equipment from ~/Workoutlog/src/store/seedData.ts (copy the data, not the code).
3. src/lib/workouts.ts, pure functions only:
   - sessionVolume(sets) = sum of weight_kg × reps over completed sets
   - bestSet(sets) using estimated 1RM (Epley: w × (1 + reps/30))
   - isPR(set, history) for an exercise
   - buildRepeatTemplate(lastSessionNamed) → exercises + last weights/reps to prefill a new session
   - dailySummaryText(date, sessions, sets, exercises, foodTotals) → plain text, e.g.
     "15 Dec — Push (52 min): Bench 3×8 @ 60kg (PR), OHP 3×10 @ 30kg … Volume 6,240 kg. Food: 2,150 kcal, P 140g"
4. src/hooks/useWorkouts.ts following the pattern of useActivityLog.ts.
5. UI: new "Train" tab, mobile-first, reusing existing index.css classes and components' look.
   a. Train home: today's session(s) + recent sessions list with date, name, duration, volume.
   b. Start session: type a name, or "Repeat last <name>" which prefills from buildRepeatTemplate.
   c. Logging screen: add exercise (search existing or add new), add sets (weight, reps, optional RPE),
      tick complete, rest timer (port the logic of ~/Workoutlog/src/components/workout/RestTimer.tsx).
      Finish → ask optional calories burned; if given, also insert an activity_log row named after the
      session so net calories keep working.
   d. Exercise detail: last 10 sessions for that exercise, best set, PR badge.
   e. Past days allowed, like food logging.
6. Export:
   - Settings: "Export workouts CSV" next to the existing food export
     (columns: date, session, exercise, set_number, weight_kg, reps, rpe, completed). Reuse csvEscape.
   - Train home: "Copy today's summary" button → clipboard with dailySummaryText (for pasting to his
     trainer bot until automation lands).
7. Update CLAUDE.md (layout table, tables list) and README.

RULES
- Work in THIS repo on a branch feat/workouts. Do not create a new repo.
- Ask before adding any npm dependency. There is no test runner: write tests for src/lib/workouts.ts
  with node:test (node --test --experimental-strip-types) and add an npm "test" script. If that can't
  work, stop and ask before adding vitest.
- No AI calls in this block. Do not touch api/coach.ts or api/analyze-food.ts.
- No secrets anywhere; nothing new gets a VITE_ prefix.
- Every new table gets RLS + policies in the new numbered migration. Never edit old migrations.
- Don't change food logging. Net calories must still = food − activity_log.
- Port ideas from ~/Workoutlog, rewrite in NutriLog's style. Never copy src/utils/aiCoach.ts
  (it calls OpenRouter from the browser with a key in localStorage).
- Store weight in kg; display via src/lib/units.ts. Dates via src/lib/date.ts (Singapore day).
- If 6 bottom-nav tabs are cramped at 375px wide, move Profile into Settings and log it.
- If anything is ambiguous, pick the simpler option and log it in DECISIONS.md.

OUTPUT
- Branch feat/workouts with small, readable commits.
- The exact SQL to run in the Supabase SQL editor (005 migration) and the order to do it in.
- npm test passing, npm run build clean.
- DECISIONS.md.
- Push the branch so Vercel makes a preview URL; give me the URL.
- Dry run on my phone: log one real session on the preview, export the workouts CSV, copy the summary.
- Handover note: what to run in Supabase, what's unfinished, 3 things to check first.
