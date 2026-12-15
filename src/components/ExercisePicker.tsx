import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Modal } from './Modal';
import { ALL_MUSCLES, EQUIPMENT, MUSCLE_GROUPS, MUSCLE_LABELS } from '../lib/muscles';
import type { Exercise, ExerciseSaveFields, MuscleId } from '../types';

interface ExercisePickerProps {
  exercises: Exercise[];
  onPick: (ex: Exercise) => void;
  onCreate: (fields: ExerciseSaveFields) => Promise<Exercise | null>;
  onClose: () => void;
}

export function ExercisePicker({ exercises, onPick, onCreate, onClose }: ExercisePickerProps) {
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [group, setGroup] = useState<string>('Chest');
  const [equipment, setEquipment] = useState<string>('Barbell');
  const [primary, setPrimary] = useState<MuscleId[]>([]);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return exercises;
    return exercises.filter((e) => e.name.toLowerCase().includes(q) || e.muscle_group.toLowerCase().includes(q));
  }, [exercises, query]);

  const exact = exercises.some((e) => e.name.toLowerCase() === query.trim().toLowerCase());

  const togglePrimary = (m: MuscleId) =>
    setPrimary((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p, m]));

  const create = async () => {
    setSaving(true);
    const ex = await onCreate({
      name: query.trim(),
      muscle_group: group,
      equipment,
      primary_muscles: primary,
      secondary_muscles: [],
    });
    setSaving(false);
    if (ex) onPick(ex);
  };

  return (
    <Modal onClose={onClose}>
        <div className="modal-head">
          <span className="modal-title">{creating ? 'New exercise' : 'Add exercise'}</span>
          <button className="icon-btn" onClick={onClose} aria-label="Close" type="button">
            <X size={18} />
          </button>
        </div>

        <input
          className="input"
          placeholder="Search or name a new exercise"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />

        {creating ? (
          <>
            <div className="grid-2">
              <label className="field">
                <span className="field-label">Group</span>
                <select className="input" value={group} onChange={(e) => setGroup(e.target.value)}>
                  {MUSCLE_GROUPS.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Equipment</span>
                <select className="input" value={equipment} onChange={(e) => setEquipment(e.target.value)}>
                  {EQUIPMENT.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="field">
              <span className="field-label">Muscles worked (for the body map)</span>
              <div className="chip-wrap">
                {ALL_MUSCLES.map((m) => (
                  <button
                    key={m}
                    className={`chip${primary.includes(m) ? ' active' : ''}`}
                    onClick={() => togglePrimary(m)}
                    type="button"
                  >
                    {MUSCLE_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setCreating(false)} type="button">
                Back
              </button>
              <button
                className="btn btn-primary"
                onClick={create}
                disabled={saving || !query.trim() || primary.length === 0}
                type="button"
              >
                {saving ? 'Saving…' : 'Create'}
              </button>
            </div>
          </>
        ) : (
          <div className="results-list picker-list">
            {query.trim() && !exact && (
              <button className="result-item" onClick={() => setCreating(true)} type="button">
                <span className="result-name">
                  <Plus size={14} /> Create “{query.trim()}”
                </span>
              </button>
            )}
            {filtered.map((e) => (
              <button key={e.id} className="result-item" onClick={() => onPick(e)} type="button">
                <span className="result-name">{e.name}</span>
                <span className="result-meta">
                  {e.muscle_group} · {e.equipment}
                </span>
              </button>
            ))}
            {filtered.length === 0 && !query.trim() && <div className="meal-empty">No exercises yet</div>}
          </div>
        )}
    </Modal>
  );
}
