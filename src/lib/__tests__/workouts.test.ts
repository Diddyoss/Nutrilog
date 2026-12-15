import { describe, it, expect } from 'vitest';
import {
  bestSet,
  estimated1RM,
  isPR,
  muscleFatigue,
  plannedSets,
  sessionMinutes,
  sessionVolume,
  templateMuscleLoad,
} from '../workouts';

const set = (weight_kg: number, reps: number, completed = true, rpe: number | null = null) => ({
  weight_kg,
  reps,
  completed,
  rpe,
});

describe('sessionVolume', () => {
  it('counts only completed sets', () => {
    expect(sessionVolume([set(60, 8), set(60, 8), set(100, 5, false)])).toBe(960);
  });

  it('is 0 for no sets', () => {
    expect(sessionVolume([])).toBe(0);
  });
});

describe('estimated1RM', () => {
  it('returns the weight for a single', () => {
    expect(estimated1RM(100, 1)).toBe(100);
  });

  it('uses Epley for multiple reps', () => {
    expect(estimated1RM(60, 10)).toBeCloseTo(80);
  });

  it('is 0 for 0 reps', () => {
    expect(estimated1RM(60, 0)).toBe(0);
  });
});

describe('bestSet', () => {
  it('picks the highest e1RM completed set', () => {
    const sets = [set(60, 10), set(80, 3), set(200, 1, false)];
    expect(bestSet(sets)).toBe(sets[1]); // e1RM 88 beats 80; the 200 single was not completed
  });

  it('is null when nothing was completed', () => {
    expect(bestSet([set(100, 5, false)])).toBeNull();
  });
});

describe('isPR', () => {
  it('is true when the set beats every earlier set', () => {
    expect(isPR(set(70, 8), [set(60, 8), set(65, 8)])).toBe(true);
  });

  it('is false for a tie, the first ever set, or an incomplete set', () => {
    expect(isPR(set(60, 8), [set(60, 8)])).toBe(false);
    expect(isPR(set(60, 8), [])).toBe(false);
    expect(isPR(set(90, 8, false), [set(60, 8)])).toBe(false);
  });
});

const bench = { id: 'b', primary_muscles: ['chest' as const], secondary_muscles: ['triceps' as const] };
const now = new Date('2026-12-15T12:00:00Z');

describe('muscleFatigue', () => {
  const sessions = [{ id: 's1', started_at: '2026-12-15T11:00:00Z' }];
  const sets = Array.from({ length: 4 }, () => ({ session_id: 's1', exercise_id: 'b', ...set(60, 8) }));

  it('fatigues primary muscles more than secondary ones', () => {
    const f = muscleFatigue(sessions, sets, [bench], now);
    expect(f.chest.level).toBeGreaterThan(f.triceps.level);
    expect(f.chest.level).toBeGreaterThan(0.5);
    expect(f.chest.level).toBeLessThanOrEqual(1);
    expect(f.quads.level).toBe(0);
    expect(f.chest.weeklySets).toBe(4);
    expect(f.triceps.weeklySets).toBe(2);
    expect(f.chest.hoursToFresh).toBeGreaterThan(0);
  });

  it('decays over time', () => {
    const fresh = muscleFatigue(sessions, sets, [bench], now);
    const later = muscleFatigue(sessions, sets, [bench], new Date('2026-12-18T12:00:00Z'));
    expect(later.chest.level).toBeLessThan(fresh.chest.level / 5);
  });

  it('ignores incomplete sets and sessions older than a week', () => {
    const f = muscleFatigue(
      [
        { id: 'old', started_at: '2026-12-01T10:00:00Z' },
        { id: 'new', started_at: '2026-12-15T10:00:00Z' },
      ],
      [
        { session_id: 'old', exercise_id: 'b', ...set(60, 8) },
        { session_id: 'new', exercise_id: 'b', ...set(60, 8, false) },
      ],
      [bench],
      now
    );
    expect(f.chest.level).toBe(0);
    expect(f.chest.lastTrained).toBeNull();
  });
});

describe('templateMuscleLoad', () => {
  it('weights secondary muscles at half', () => {
    expect(templateMuscleLoad([{ exercise_id: 'b', sets: 4 }], [bench])).toEqual({ chest: 4, triceps: 2 });
  });
});

describe('plannedSets', () => {
  const items = [{ exercise_id: 'b', sets: 2, reps_min: 6, reps_max: 10, rest_seconds: 90 }];

  it('prefills weight from the latest completed set and reps from the top of the range', () => {
    const history = [
      { exercise_id: 'b', weight_kg: 999, reps: 5, completed: false },
      { exercise_id: 'b', weight_kg: 62.5, reps: 8, completed: true },
    ];
    const out = plannedSets(items, history);
    expect(out).toHaveLength(2);
    expect(out[1]).toEqual({ exercise_id: 'b', set_number: 2, weight_kg: 62.5, reps: 10, completed: false });
  });

  it('starts at 0 kg with no history', () => {
    expect(plannedSets(items, [])[0].weight_kg).toBe(0);
  });
});

describe('sessionMinutes', () => {
  it('is null while the session is open', () => {
    expect(sessionMinutes({ started_at: '2026-12-15T10:00:00Z', ended_at: null })).toBeNull();
  });

  it('rounds to whole minutes', () => {
    expect(sessionMinutes({ started_at: '2026-12-15T10:00:00Z', ended_at: '2026-12-15T10:52:00Z' })).toBe(52);
  });
});
