// Pure workout maths — no React, no Supabase. Tests: src/lib/__tests__/workouts.test.ts
import type { Exercise, MuscleId, TemplateExercise, WorkoutSession, WorkoutSet } from '../types';

type SetLike = Pick<WorkoutSet, 'weight_kg' | 'reps' | 'completed'> & Partial<Pick<WorkoutSet, 'rpe'>>;

export function isWorkingSet(s: SetLike): boolean {
  return s.completed && s.reps > 0;
}

/** Sum of weight × reps over completed sets. */
export function sessionVolume(sets: SetLike[]): number {
  return sets.reduce((sum, s) => (isWorkingSet(s) ? sum + s.weight_kg * s.reps : sum), 0);
}

/** Epley estimated one-rep max. */
export function estimated1RM(weightKg: number, reps: number): number {
  if (reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

/** The completed set with the highest estimated 1RM, or null. */
export function bestSet<T extends SetLike>(sets: T[]): T | null {
  let best: T | null = null;
  for (const s of sets) {
    if (!isWorkingSet(s)) continue;
    if (!best || estimated1RM(s.weight_kg, s.reps) > estimated1RM(best.weight_kg, best.reps)) best = s;
  }
  return best;
}

/** True when the set beats every earlier set of the same exercise on estimated 1RM (first ever set: false). */
export function isPR(set: SetLike, history: SetLike[]): boolean {
  if (!isWorkingSet(set)) return false;
  const prev = bestSet(history);
  if (!prev) return false;
  return estimated1RM(set.weight_kg, set.reps) > estimated1RM(prev.weight_kg, prev.reps);
}

// ============ Fatigue ============
//
// Each completed set adds stimulus to its muscles (primary 1.0, secondary 0.5), scaled by RPE when
// given. Stimulus decays exponentially; a muscle counts as recovered after RECOVERY_HOURS.
// Level = remaining stimulus / FATIGUE_CAP, clamped 0–1 (≈6 hard sets just done = fully fatigued).

export const RECOVERY_HOURS: Record<MuscleId, number> = {
  chest: 72,
  shoulders: 48,
  rear_delts: 48,
  biceps: 48,
  triceps: 48,
  forearms: 48,
  abs: 48,
  obliques: 48,
  traps: 48,
  upper_back: 72,
  lats: 72,
  lower_back: 72,
  glutes: 72,
  quads: 72,
  hamstrings: 72,
  adductors: 48,
  calves: 48,
};

export const FATIGUE_CAP = 6;
export const SECONDARY_FACTOR = 0.5;
/** Below this level a muscle is shown as fresh. */
export const FRESH_LEVEL = 0.15;
const HOUR_MS = 3_600_000;

function setStimulus(rpe: number | null | undefined): number {
  if (rpe == null) return 1;
  return Math.min(1.25, Math.max(0.5, rpe / 8));
}

/** e^(-t/τ) with τ = recovery / 3, so ~5% of the stimulus remains at the recovery time. */
function decay(muscle: MuscleId, hoursAgo: number): number {
  const tau = RECOVERY_HOURS[muscle] / 3;
  return Math.exp(-Math.max(0, hoursAgo) / tau);
}

export interface MuscleStatus {
  /** 0 = fresh, 1 = fully fatigued */
  level: number;
  /** hours until level drops below FRESH_LEVEL (0 if already fresh) */
  hoursToFresh: number;
  lastTrained: string | null;
  /** completed sets in the last 7 days, primary + secondary × 0.5 */
  weeklySets: number;
}

export function muscleFatigue(
  sessions: Pick<WorkoutSession, 'id' | 'started_at'>[],
  sets: Pick<WorkoutSet, 'session_id' | 'exercise_id' | 'completed' | 'reps' | 'weight_kg' | 'rpe'>[],
  exercises: Pick<Exercise, 'id' | 'primary_muscles' | 'secondary_muscles'>[],
  now: Date = new Date()
): Record<MuscleId, MuscleStatus> {
  const sessionStart = new Map(sessions.map((s) => [s.id, new Date(s.started_at).getTime()]));
  const exById = new Map(exercises.map((e) => [e.id, e]));
  const raw = {} as Record<MuscleId, number>;
  const last = {} as Record<MuscleId, number>;
  const weekly = {} as Record<MuscleId, number>;
  for (const m of Object.keys(RECOVERY_HOURS) as MuscleId[]) {
    raw[m] = 0;
    weekly[m] = 0;
  }

  for (const s of sets) {
    if (!isWorkingSet(s)) continue;
    const t = sessionStart.get(s.session_id);
    const ex = exById.get(s.exercise_id);
    if (t == null || !ex) continue;
    const hoursAgo = (now.getTime() - t) / HOUR_MS;
    if (hoursAgo > 24 * 7) continue;
    const stim = setStimulus(s.rpe);
    const hit = (muscles: MuscleId[], factor: number) => {
      for (const m of muscles) {
        if (!(m in raw)) continue;
        raw[m] += stim * factor * decay(m, hoursAgo);
        weekly[m] += factor;
        if (last[m] == null || t > last[m]) last[m] = t;
      }
    };
    hit(ex.primary_muscles, 1);
    hit(ex.secondary_muscles, SECONDARY_FACTOR);
  }

  const out = {} as Record<MuscleId, MuscleStatus>;
  for (const m of Object.keys(raw) as MuscleId[]) {
    const level = Math.min(1, raw[m] / FATIGUE_CAP);
    const threshold = FRESH_LEVEL * FATIGUE_CAP;
    const tau = RECOVERY_HOURS[m] / 3;
    out[m] = {
      level,
      hoursToFresh: raw[m] > threshold ? Math.ceil(tau * Math.log(raw[m] / threshold)) : 0,
      lastTrained: last[m] != null ? new Date(last[m]).toISOString() : null,
      weeklySets: weekly[m],
    };
  }
  return out;
}

/** Planned stimulus of a designed workout per muscle, in set-equivalents (secondary × 0.5). */
export function templateMuscleLoad(
  items: Pick<TemplateExercise, 'exercise_id' | 'sets'>[],
  exercises: Pick<Exercise, 'id' | 'primary_muscles' | 'secondary_muscles'>[]
): Partial<Record<MuscleId, number>> {
  const exById = new Map(exercises.map((e) => [e.id, e]));
  const load: Partial<Record<MuscleId, number>> = {};
  for (const item of items) {
    const ex = exById.get(item.exercise_id);
    if (!ex) continue;
    for (const m of ex.primary_muscles) load[m] = (load[m] ?? 0) + item.sets;
    for (const m of ex.secondary_muscles) load[m] = (load[m] ?? 0) + item.sets * SECONDARY_FACTOR;
  }
  return load;
}

/**
 * Sets to pre-create when starting a session from a designed workout. Weight is prefilled from the
 * most recent completed set of that exercise in `history` (newest first), reps from the top of the range.
 */
export function plannedSets(
  items: TemplateExercise[],
  history: Pick<WorkoutSet, 'exercise_id' | 'weight_kg' | 'completed' | 'reps'>[]
): { exercise_id: string; set_number: number; weight_kg: number; reps: number; completed: boolean }[] {
  const out: { exercise_id: string; set_number: number; weight_kg: number; reps: number; completed: boolean }[] =
    [];
  for (const item of items) {
    const lastSet = history.find((s) => s.exercise_id === item.exercise_id && isWorkingSet(s));
    for (let i = 1; i <= item.sets; i++) {
      out.push({
        exercise_id: item.exercise_id,
        set_number: i,
        weight_kg: lastSet?.weight_kg ?? 0,
        reps: item.reps_max,
        completed: false,
      });
    }
  }
  return out;
}

/** Duration in minutes, or null while a session is still open. */
export function sessionMinutes(s: Pick<WorkoutSession, 'started_at' | 'ended_at'>): number | null {
  if (!s.ended_at) return null;
  return Math.max(0, Math.round((new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60_000));
}
