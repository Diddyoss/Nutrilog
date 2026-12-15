import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { BodyMap, BodyMapLegend } from './BodyMap';
import { ExercisePicker } from './ExercisePicker';
import { Modal } from './Modal';
import { Presence } from './Presence';
import { templateMuscleLoad } from '../lib/workouts';
import type { Exercise, MuscleId, TemplateExercise, WorkoutTemplate } from '../types';
import type { TemplateDraft, WorkoutsApi } from '../hooks/useWorkouts';

const DEFAULT_ITEM: Omit<TemplateExercise, 'exercise_id'> = { sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 };

function Num({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <label className="field tpl-num">
      <span className="field-label">{label}</span>
      <input
        className="input"
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, parseInt(e.target.value, 10) || 0))}
      />
    </label>
  );
}

interface TemplateEditorProps {
  template: WorkoutTemplate | null;
  api: WorkoutsApi;
  onClose: () => void;
}

/** Design a workout: pick exercises, set sets / rep range / rest, and preview which muscles it hits. */
export function TemplateEditor({ template, api, onClose }: TemplateEditorProps) {
  const [draft, setDraft] = useState<TemplateDraft>(
    template
      ? { id: template.id, name: template.name, notes: template.notes, exercises: template.exercises }
      : { name: '', notes: null, exercises: [] }
  );
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const exById = useMemo(() => new Map(api.exercises.map((e) => [e.id, e])), [api.exercises]);

  const load = useMemo(() => templateMuscleLoad(draft.exercises, api.exercises), [draft.exercises, api.exercises]);
  const levels = useMemo(() => {
    const max = Math.max(1, ...Object.values(load).map((v) => v ?? 0));
    const out: Partial<Record<MuscleId, number>> = {};
    for (const [m, v] of Object.entries(load) as [MuscleId, number][]) out[m] = v / max;
    return out;
  }, [load]);
  const totalSets = draft.exercises.reduce((n, e) => n + e.sets, 0);

  const setItem = (i: number, patch: Partial<TemplateExercise>) =>
    setDraft((d) => ({ ...d, exercises: d.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) }));

  const move = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const j = i + dir;
      if (j < 0 || j >= d.exercises.length) return d;
      const list = [...d.exercises];
      [list[i], list[j]] = [list[j], list[i]];
      return { ...d, exercises: list };
    });

  const remove = (i: number) => setDraft((d) => ({ ...d, exercises: d.exercises.filter((_, j) => j !== i) }));

  const add = (ex: Exercise) => {
    setPicking(false);
    setDraft((d) => ({ ...d, exercises: [...d.exercises, { exercise_id: ex.id, ...DEFAULT_ITEM }] }));
  };

  const save = async () => {
    setSaving(true);
    const ok = await api.saveTemplate(draft);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal onClose={onClose}>
      <div className="modal-head">
        <h2 className="modal-title">{template ? 'Edit workout' : 'Design a workout'}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close" type="button">
          <X size={18} />
        </button>
      </div>

      <input
        className="input"
        placeholder="Name, e.g. Push A"
        value={draft.name}
        onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
      />

      <div className="tpl-preview">
        <BodyMap levels={levels} tone="plan" />
        <BodyMapLegend tone="plan" />
        <div className="caption center">
          {draft.exercises.length} exercises · {totalSets} sets
        </div>
      </div>

      {draft.exercises.map((item, i) => (
        <div key={`${item.exercise_id}-${i}`} className="tpl-item">
          <div className="ex-head">
            <span className="ex-name">{exById.get(item.exercise_id)?.name ?? 'Unknown exercise'}</span>
            <div className="tpl-item-tools">
              <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" type="button">
                <ArrowUp size={14} />
              </button>
              <button
                className="icon-btn"
                onClick={() => move(i, 1)}
                disabled={i === draft.exercises.length - 1}
                aria-label="Move down"
                type="button"
              >
                <ArrowDown size={14} />
              </button>
              <button className="icon-btn" onClick={() => remove(i)} aria-label="Remove" type="button">
                <X size={14} />
              </button>
            </div>
          </div>
          <div className="tpl-nums">
            <Num label="Sets" value={item.sets} onChange={(n) => setItem(i, { sets: n })} />
            <Num label="Reps min" value={item.reps_min} onChange={(n) => setItem(i, { reps_min: n })} />
            <Num label="Reps max" value={item.reps_max} onChange={(n) => setItem(i, { reps_max: n })} />
            <Num label="Rest s" value={item.rest_seconds} onChange={(n) => setItem(i, { rest_seconds: n })} />
          </div>
        </div>
      ))}

      <button className="btn btn-secondary btn-block" onClick={() => setPicking(true)} type="button">
        <Plus size={16} /> Add exercise
      </button>

      <div className="modal-actions">
        <button className="btn btn-secondary" onClick={onClose} type="button">
          Cancel
        </button>
        <button
          className="btn btn-primary"
          onClick={save}
          disabled={saving || !draft.name.trim() || draft.exercises.length === 0}
          type="button"
        >
          {saving ? <span className="spinner" /> : 'Save workout'}
        </button>
      </div>

      {/* Nested Modal portals to <body>; clicks inside still stop at this dialog's stopPropagation. */}
      <Presence show={picking}>
        <ExercisePicker
          exercises={api.exercises}
          onPick={add}
          onCreate={api.createExercise}
          onClose={() => setPicking(false)}
        />
      </Presence>
    </Modal>
  );
}
