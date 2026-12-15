import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { isMissingTableError } from '../lib/db';
import { addDays, toDateStr, todayStr } from '../lib/date';
import { STARTER_EXERCISES } from '../lib/exerciseLibrary';
import { plannedSets } from '../lib/workouts';
import { useToast } from '../components/Toast';
import type {
  Exercise,
  ExerciseSaveFields,
  TemplateExercise,
  WorkoutSession,
  WorkoutSet,
  WorkoutTemplate,
} from '../types';

/** How far back sessions/sets are loaded (fatigue only needs 7 days; history lists use the rest). */
const HISTORY_DAYS = 60;

export type WorkoutsStatus = 'loading' | 'ready' | 'needs_migration' | 'error';

export interface TemplateDraft {
  id?: string;
  name: string;
  notes: string | null;
  exercises: TemplateExercise[];
}

export function useWorkouts() {
  const [status, setStatus] = useState<WorkoutsStatus>('loading');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const seeded = useRef(false);
  const { toast } = useToast();

  const refresh = useCallback(async () => {
    const since = toDateStr(addDays(new Date(), -HISTORY_DAYS));
    const [exRes, tplRes, sesRes] = await Promise.all([
      supabase.from('exercise').select('*').order('name'),
      supabase.from('workout_template').select('*').order('updated_at', { ascending: false }),
      supabase
        .from('workout_session')
        .select('*')
        .gte('log_date', since)
        .order('started_at', { ascending: false }),
    ]);
    const firstError = exRes.error ?? tplRes.error ?? sesRes.error;
    if (firstError) {
      setStatus(isMissingTableError(firstError) ? 'needs_migration' : 'error');
      return;
    }

    let exList = (exRes.data as Exercise[]) ?? [];
    if (exList.length === 0 && !seeded.current) {
      seeded.current = true;
      const { data, error } = await supabase.from('exercise').insert(STARTER_EXERCISES).select('*');
      // 23505 = another tab seeded first; the next refresh picks those rows up.
      if (!error) exList = ((data as Exercise[]) ?? []).sort((a, b) => a.name.localeCompare(b.name));
    }

    const sesList = (sesRes.data as WorkoutSession[]) ?? [];
    let setList: WorkoutSet[] = [];
    if (sesList.length > 0) {
      const { data, error } = await supabase
        .from('workout_set')
        .select('*')
        .in(
          'session_id',
          sesList.map((s) => s.id)
        )
        .order('created_at', { ascending: false });
      if (error) {
        setStatus('error');
        return;
      }
      setList = (data as WorkoutSet[]) ?? [];
    }

    setExercises(exList);
    setTemplates((tplRes.data as WorkoutTemplate[]) ?? []);
    setSessions(sesList);
    setSets(setList);
    setStatus('ready');
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // ============ Exercises ============

  const createExercise = useCallback(
    async (fields: ExerciseSaveFields): Promise<Exercise | null> => {
      const { data, error } = await supabase.from('exercise').insert(fields).select('*').single();
      if (error) {
        toast(error.code === '23505' ? 'You already have an exercise with that name' : 'Could not save exercise');
        return null;
      }
      const ex = data as Exercise;
      setExercises((prev) => [...prev, ex].sort((a, b) => a.name.localeCompare(b.name)));
      return ex;
    },
    [toast]
  );

  // ============ Designed workouts ============

  const saveTemplate = useCallback(
    async (draft: TemplateDraft): Promise<boolean> => {
      const row = {
        name: draft.name.trim(),
        notes: draft.notes,
        exercises: draft.exercises,
        updated_at: new Date().toISOString(),
      };
      const { error } = draft.id
        ? await supabase.from('workout_template').update(row).eq('id', draft.id)
        : await supabase.from('workout_template').insert(row);
      if (error) {
        toast('Could not save workout');
        return false;
      }
      await refresh();
      return true;
    },
    [refresh, toast]
  );

  const deleteTemplate = useCallback(
    async (id: string): Promise<boolean> => {
      const { error } = await supabase.from('workout_template').delete().eq('id', id);
      if (error) {
        toast('Could not delete workout');
        return false;
      }
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      return true;
    },
    [toast]
  );

  // ============ Sessions & sets ============

  const startSession = useCallback(
    async (name: string, date: string, template?: WorkoutTemplate): Promise<string | null> => {
      // Past days get a midday timestamp so fatigue lands on the right day.
      const started_at = date === todayStr() ? new Date().toISOString() : new Date(`${date}T12:00:00`).toISOString();
      const { data, error } = await supabase
        .from('workout_session')
        .insert({ name: name.trim() || 'Workout', log_date: date, started_at, template_id: template?.id ?? null })
        .select('*')
        .single();
      if (error) {
        toast('Could not start workout');
        return null;
      }
      const session = data as WorkoutSession;
      if (template && template.exercises.length > 0) {
        const rows = plannedSets(template.exercises, sets).map((s) => ({ ...s, session_id: session.id }));
        const { error: setErr } = await supabase.from('workout_set').insert(rows);
        if (setErr) toast('Workout started, but the planned sets could not be added');
      }
      await refresh();
      return session.id;
    },
    [sets, refresh, toast]
  );

  const addSet = useCallback(
    async (sessionId: string, exerciseId: string): Promise<boolean> => {
      const existing = sets.filter((s) => s.session_id === sessionId && s.exercise_id === exerciseId);
      const prev = existing.reduce<WorkoutSet | null>(
        (best, s) => (!best || s.set_number > best.set_number ? s : best),
        null
      );
      const lastEver = sets.find((s) => s.exercise_id === exerciseId && s.completed);
      const { data, error } = await supabase
        .from('workout_set')
        .insert({
          session_id: sessionId,
          exercise_id: exerciseId,
          set_number: (prev?.set_number ?? 0) + 1,
          weight_kg: prev?.weight_kg ?? lastEver?.weight_kg ?? 0,
          reps: prev?.reps ?? lastEver?.reps ?? 0,
          completed: false,
        })
        .select('*')
        .single();
      if (error) {
        toast('Could not add set');
        return false;
      }
      setSets((p) => [data as WorkoutSet, ...p]);
      return true;
    },
    [sets, toast]
  );

  const updateSet = useCallback(
    async (id: string, patch: Partial<Pick<WorkoutSet, 'weight_kg' | 'reps' | 'rpe' | 'completed'>>) => {
      setSets((p) => p.map((s) => (s.id === id ? { ...s, ...patch } : s)));
      const { error } = await supabase.from('workout_set').update(patch).eq('id', id);
      if (error) {
        toast('Could not save set');
        await refresh();
      }
    },
    [refresh, toast]
  );

  const deleteSet = useCallback(
    async (id: string) => {
      setSets((p) => p.filter((s) => s.id !== id));
      const { error } = await supabase.from('workout_set').delete().eq('id', id);
      if (error) {
        toast('Could not delete set');
        await refresh();
      }
    },
    [refresh, toast]
  );

  /** Close the session; optional calories also go to activity_log so net calories stay correct. */
  const finishSession = useCallback(
    async (session: WorkoutSession, caloriesBurned: number | null): Promise<boolean> => {
      const { error } = await supabase
        .from('workout_session')
        .update({ ended_at: new Date().toISOString(), calories_burned: caloriesBurned })
        .eq('id', session.id);
      if (error) {
        toast('Could not finish workout');
        return false;
      }
      if (caloriesBurned && caloriesBurned > 0) {
        const { error: actErr } = await supabase.from('activity_log').insert({
          log_date: session.log_date,
          activity_name: session.name,
          calories_burned: caloriesBurned,
        });
        if (actErr) toast('Workout saved, but calories could not be added to Activity');
      }
      await refresh();
      return true;
    },
    [refresh, toast]
  );

  const deleteSession = useCallback(
    async (id: string): Promise<boolean> => {
      const { error } = await supabase.from('workout_session').delete().eq('id', id);
      if (error) {
        toast('Could not delete workout');
        return false;
      }
      setSessions((p) => p.filter((s) => s.id !== id));
      setSets((p) => p.filter((s) => s.session_id !== id));
      return true;
    },
    [toast]
  );

  return {
    status,
    exercises,
    templates,
    sessions,
    sets,
    refresh,
    createExercise,
    saveTemplate,
    deleteTemplate,
    startSession,
    addSet,
    updateSet,
    deleteSet,
    finishSession,
    deleteSession,
  };
}

export type WorkoutsApi = ReturnType<typeof useWorkouts>;
