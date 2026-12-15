import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Trophy, X } from 'lucide-react';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';
import { Modal } from './Modal';
import { Presence } from './Presence';
import { kgToLbs, lbsToKg, round1 } from '../lib/units';
import { isPR, sessionMinutes, sessionVolume } from '../lib/workouts';
import { ExercisePicker } from './ExercisePicker';
import type { Exercise, Units, WorkoutSession, WorkoutSet } from '../types';
import type { WorkoutsApi } from '../hooks/useWorkouts';

const toDisplay = (kg: number, units: Units) => round1(units === 'imperial' ? kgToLbs(kg) : kg);
const fromDisplay = (v: number, units: Units) => (units === 'imperial' ? lbsToKg(v) : v);

function NumInput({
  value,
  onCommit,
  step,
  label,
  placeholder,
}: {
  value: number | null;
  onCommit: (v: number | null) => void;
  step: string;
  label: string;
  placeholder?: string;
}) {
  const [text, setText] = useState(value == null ? '' : String(value));
  useEffect(() => setText(value == null ? '' : String(value)), [value]);
  return (
    <input
      className="input set-input"
      inputMode="decimal"
      type="number"
      step={step}
      min={0}
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const n = text.trim() === '' ? null : Number(text);
        if (n !== value && (n == null || Number.isFinite(n))) onCommit(n);
      }}
    />
  );
}

function SetRow({
  set,
  units,
  pr,
  onUpdate,
  onDelete,
}: {
  set: WorkoutSet;
  units: Units;
  pr: boolean;
  onUpdate: WorkoutsApi['updateSet'];
  onDelete: (id: string) => void;
}) {
  return (
    <div className={`set-row${set.completed ? ' done' : ''}`}>
      <span className="set-num">{pr ? <Trophy size={13} aria-label="PR" /> : set.set_number}</span>
      <NumInput
        value={toDisplay(set.weight_kg, units)}
        step="0.5"
        label="Weight"
        onCommit={(v) => onUpdate(set.id, { weight_kg: fromDisplay(v ?? 0, units) })}
      />
      <NumInput value={set.reps} step="1" label="Reps" onCommit={(v) => onUpdate(set.id, { reps: Math.round(v ?? 0) })} />
      <NumInput
        value={set.rpe}
        step="0.5"
        label="RPE"
        placeholder="–"
        onCommit={(v) => onUpdate(set.id, { rpe: v == null ? null : Math.min(10, Math.max(1, v)) })}
      />
      <button
        className={`icon-btn set-check${set.completed ? ' armed' : ''}`}
        onClick={() => onUpdate(set.id, { completed: !set.completed })}
        aria-label={set.completed ? 'Mark not done' : 'Mark done'}
        type="button"
      >
        <Check size={16} />
      </button>
      <button className="icon-btn set-del" onClick={() => onDelete(set.id)} aria-label="Delete set" type="button">
        <X size={14} />
      </button>
    </div>
  );
}

function FinishModal({
  onConfirm,
  onClose,
}: {
  onConfirm: (calories: number | null) => Promise<void>;
  onClose: () => void;
}) {
  const [kcal, setKcal] = useState('');
  const [saving, setSaving] = useState(false);
  return (
    <Modal onClose={onClose}>
        <div className="modal-head">
          <h2 className="modal-title">Finish workout</h2>
        </div>
        <label className="field">
          <span className="field-label">Calories burned (optional)</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="e.g. 250"
            value={kcal}
            onChange={(e) => setKcal(e.target.value)}
          />
        </label>
        <p className="caption">If you enter calories, they're added to Activity and count toward net calories.</p>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose} type="button">
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              const n = parseInt(kcal, 10);
              await onConfirm(Number.isFinite(n) && n > 0 ? n : null);
              setSaving(false);
            }}
            type="button"
          >
            {saving ? <span className="spinner" /> : 'Finish'}
          </button>
        </div>
    </Modal>
  );
}

interface SessionCardProps {
  session: WorkoutSession;
  units: Units;
  api: WorkoutsApi;
}

export function SessionCard({ session, units, api }: SessionCardProps) {
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const exById = useMemo(() => new Map(api.exercises.map((e) => [e.id, e])), [api.exercises]);

  const mySets = useMemo(() => api.sets.filter((s) => s.session_id === session.id), [api.sets, session.id]);

  // Exercises in the order they were first added; sets by number.
  const groups = useMemo(() => {
    const byEx = new Map<string, WorkoutSet[]>();
    const ordered = [...mySets].sort((a, b) => a.created_at.localeCompare(b.created_at));
    for (const s of ordered) byEx.set(s.exercise_id, [...(byEx.get(s.exercise_id) ?? []), s]);
    return [...byEx.entries()].map(([exId, list]) => ({
      exercise: exById.get(exId),
      exId,
      sets: list.sort((a, b) => a.set_number - b.set_number),
    }));
  }, [mySets, exById]);

  // Earlier sets of each exercise from other sessions, for PR badges.
  const historyFor = (exId: string) =>
    api.sets.filter((s) => s.exercise_id === exId && s.session_id !== session.id);

  const mins = sessionMinutes(session);
  const volume = sessionVolume(mySets);
  const open = !session.ended_at;

  const pick = async (ex: Exercise) => {
    setPicking(false);
    await api.addSet(session.id, ex.id);
  };

  return (
    <section className="card session-card">
      <div className="session-head">
        <div>
          <div className="entry-name">{session.name}</div>
          <div className="entry-meta">
            {open ? 'In progress' : `${mins} min`} · {Math.round(units === 'imperial' ? kgToLbs(volume) : volume).toLocaleString()}{' '}
            {units === 'imperial' ? 'lbs' : 'kg'} volume
          </div>
        </div>
        <ConfirmDeleteButton onConfirm={() => api.deleteSession(session.id)} label="Delete workout" />
      </div>

      {groups.length === 0 && <div className="meal-empty">No exercises yet</div>}

      {groups.map(({ exercise, exId, sets }) => {
        const history = historyFor(exId);
        return (
          <div key={exId} className="ex-block">
            <div className="ex-head">
              <span className="ex-name">{exercise?.name ?? 'Unknown exercise'}</span>
              <span className="micro-label">{exercise?.muscle_group}</span>
            </div>
            <div className="set-row set-row-head micro-label">
              <span className="set-num">Set</span>
              <span>{units === 'imperial' ? 'lbs' : 'kg'}</span>
              <span>Reps</span>
              <span>RPE</span>
              <span />
              <span />
            </div>
            {sets.map((s) => (
              <SetRow
                key={s.id}
                set={s}
                units={units}
                pr={isPR(s, history)}
                onUpdate={api.updateSet}
                onDelete={api.deleteSet}
              />
            ))}
            <button className="btn-text add-set" onClick={() => api.addSet(session.id, exId)} type="button">
              <Plus size={14} /> Add set
            </button>
          </div>
        );
      })}

      <div className="session-actions">
        <button className="btn btn-secondary" onClick={() => setPicking(true)} type="button">
          <Plus size={16} /> Exercise
        </button>
        {open && (
          <button className="btn btn-primary" onClick={() => setFinishing(true)} type="button">
            Finish
          </button>
        )}
      </div>

      <Presence show={picking}>
        <ExercisePicker
          exercises={api.exercises}
          onPick={pick}
          onCreate={api.createExercise}
          onClose={() => setPicking(false)}
        />
      </Presence>
      <Presence show={finishing}>
        <FinishModal
          onClose={() => setFinishing(false)}
          onConfirm={async (kcal) => {
            const ok = await api.finishSession(session, kcal);
            if (ok) setFinishing(false);
          }}
        />
      </Presence>
    </section>
  );
}
