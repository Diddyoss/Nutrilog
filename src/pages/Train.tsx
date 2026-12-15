import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Play, Plus, X } from 'lucide-react';
import { BodyMap, BodyMapLegend } from '../components/BodyMap';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { Modal } from '../components/Modal';
import { Presence } from '../components/Presence';
import { SessionCard } from '../components/SessionCard';
import { TemplateEditor } from '../components/TemplateEditor';
import { useWorkouts } from '../hooks/useWorkouts';
import type { WorkoutsApi } from '../hooks/useWorkouts';
import { addDays, formatShortDate, toDateStr, todayStr } from '../lib/date';
import { ALL_MUSCLES, MUSCLE_LABELS } from '../lib/muscles';
import { formatWeight } from '../lib/units';
import { muscleFatigue, sessionMinutes, sessionVolume } from '../lib/workouts';
import type { MuscleId, Profile, WorkoutTemplate } from '../types';

type View = 'body' | 'log' | 'plans';

function relativeHours(h: number): string {
  if (h <= 0) return 'Recovered';
  if (h < 24) return `~${h}h to recover`;
  return `~${Math.round(h / 24)}d to recover`;
}

function daysAgo(iso: string | null): string {
  if (!iso) return 'Not trained this week';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return d <= 0 ? 'Trained today' : d === 1 ? 'Trained yesterday' : `Trained ${d} days ago`;
}

// ============ Body: fatigue map ============

function BodyView({ api }: { api: WorkoutsApi }) {
  const [selected, setSelected] = useState<MuscleId | null>(null);
  const fatigue = useMemo(
    () => muscleFatigue(api.sessions, api.sets, api.exercises),
    [api.sessions, api.sets, api.exercises]
  );
  const levels = useMemo(() => {
    const out: Partial<Record<MuscleId, number>> = {};
    for (const m of ALL_MUSCLES) out[m] = fatigue[m].level;
    return out;
  }, [fatigue]);
  const ranked = ALL_MUSCLES.filter((m) => fatigue[m].level > 0.01).sort((a, b) => fatigue[b].level - fatigue[a].level);
  const sel = selected ? fatigue[selected] : null;
  const hitsSelected = selected
    ? api.exercises.filter((e) => e.primary_muscles.includes(selected)).slice(0, 6)
    : [];

  return (
    <>
      <section className="card">
        <div className="field-label-row">
          <span className="micro-label">Accumulated fatigue</span>
          <span className="caption">last 7 days</span>
        </div>
        <BodyMap levels={levels} selected={selected} onSelect={(m) => setSelected(m === selected ? null : m)} />
        <BodyMapLegend />
        {selected && sel ? (
          <div className="muscle-detail">
            <div className="ex-head">
              <span className="ex-name">{MUSCLE_LABELS[selected]}</span>
              <span className="badge">{Math.round(sel.level * 100)}%</span>
            </div>
            <div className="caption">
              {daysAgo(sel.lastTrained)} · {relativeHours(sel.hoursToFresh)} · {sel.weeklySets} sets this week
            </div>
            {hitsSelected.length > 0 && (
              <div className="caption muted">Hit it with: {hitsSelected.map((e) => e.name).join(', ')}</div>
            )}
          </div>
        ) : (
          <p className="caption center">Tap a muscle for details</p>
        )}
      </section>

      <section className="card">
        <span className="micro-label">Most fatigued</span>
        {ranked.length === 0 ? (
          <div className="meal-empty">Everything is fresh. Log a workout to see fatigue build up.</div>
        ) : (
          ranked.slice(0, 6).map((m) => (
            <button key={m} className="fatigue-row" onClick={() => setSelected(m)} type="button">
              <span className="fatigue-name">{MUSCLE_LABELS[m]}</span>
              <span className="fatigue-track">
                <span className="fatigue-fill" style={{ width: `${Math.round(fatigue[m].level * 100)}%` }} />
              </span>
              <span className="caption fatigue-eta">{relativeHours(fatigue[m].hoursToFresh)}</span>
            </button>
          ))
        )}
      </section>
    </>
  );
}

// ============ Log: sessions for a day ============

function StartModal({
  templates,
  onStart,
  onClose,
}: {
  templates: WorkoutTemplate[];
  onStart: (name: string, template?: WorkoutTemplate) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (n: string, t?: WorkoutTemplate) => {
    setBusy(true);
    await onStart(n, t);
    setBusy(false);
  };
  return (
    <Modal onClose={onClose}>
        <div className="modal-head">
          <h2 className="modal-title">Start workout</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close" type="button">
            <X size={18} />
          </button>
        </div>
        {templates.length > 0 && (
          <div className="field">
            <span className="field-label">From a plan</span>
            <div className="results-list">
              {templates.map((t) => (
                <button key={t.id} className="result-item" disabled={busy} onClick={() => go(t.name, t)} type="button">
                  <span className="result-name">{t.name}</span>
                  <span className="result-meta">
                    {t.exercises.length} exercises · {t.exercises.reduce((n, e) => n + e.sets, 0)} sets
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="field">
          <span className="field-label">Or start empty</span>
          <input className="input" placeholder="Name, e.g. Push" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn btn-primary btn-block" disabled={busy} onClick={() => go(name)} type="button">
          Start
        </button>
    </Modal>
  );
}

function LogView({ api, profile }: { api: WorkoutsApi; profile: Profile }) {
  const [date, setDate] = useState(todayStr());
  const [starting, setStarting] = useState(false);
  const isToday = date === todayStr();
  const shift = (days: number) => setDate(toDateStr(addDays(new Date(`${date}T12:00:00`), days)));
  const daySessions = api.sessions
    .filter((s) => s.log_date === date)
    .sort((a, b) => a.started_at.localeCompare(b.started_at));
  const recent = api.sessions.filter((s) => s.log_date !== date).slice(0, 8);

  return (
    <>
      <div className="date-nav">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous day" type="button">
          <ChevronLeft size={18} />
        </button>
        <span className="page-title">{isToday ? 'Today' : formatShortDate(date)}</span>
        <button className="icon-btn" onClick={() => shift(1)} disabled={isToday} aria-label="Next day" type="button">
          <ChevronRight size={18} />
        </button>
      </div>

      {daySessions.map((s) => (
        <SessionCard key={s.id} session={s} units={profile.units} api={api} />
      ))}

      <button className="btn btn-primary btn-block" onClick={() => setStarting(true)} type="button">
        <Play size={16} /> Start workout
      </button>

      {recent.length > 0 && (
        <section className="card">
          <span className="micro-label">Recent</span>
          {recent.map((s) => {
            const mins = sessionMinutes(s);
            const vol = sessionVolume(api.sets.filter((x) => x.session_id === s.id));
            return (
              <button key={s.id} className="entry-row recent-row" onClick={() => setDate(s.log_date)} type="button">
                <div className="entry-info">
                  <div className="entry-name">{s.name}</div>
                  <div className="entry-meta">
                    {formatShortDate(s.log_date)}
                    {mins != null ? ` · ${mins} min` : ' · open'} · {formatWeight(Math.round(vol), profile.units)}
                  </div>
                </div>
                <ChevronRight size={16} className="muted" />
              </button>
            );
          })}
        </section>
      )}

      <Presence show={starting}>
        <StartModal
          templates={api.templates}
          onClose={() => setStarting(false)}
          onStart={async (name, t) => {
            const id = await api.startSession(name, date, t);
            if (id) setStarting(false);
          }}
        />
      </Presence>
    </>
  );
}

// ============ Plans: designed workouts ============

function PlansView({ api, onStarted }: { api: WorkoutsApi; onStarted: () => void }) {
  const [editing, setEditing] = useState<WorkoutTemplate | 'new' | null>(null);
  const exById = useMemo(() => new Map(api.exercises.map((e) => [e.id, e])), [api.exercises]);

  return (
    <>
      {api.templates.length === 0 ? (
        <div className="card empty-state">
          <span>No workouts designed yet.</span>
          <span className="caption">Pick exercises, sets and rep ranges, and see which muscles a plan hits.</span>
        </div>
      ) : (
        api.templates.map((t) => {
          const groups = [...new Set(t.exercises.map((e) => exById.get(e.exercise_id)?.muscle_group).filter(Boolean))];
          return (
            <section key={t.id} className="card plan-card">
              <div className="ex-head">
                <div>
                  <div className="entry-name">{t.name}</div>
                  <div className="entry-meta">
                    {t.exercises.length} exercises · {t.exercises.reduce((n, e) => n + e.sets, 0)} sets
                    {groups.length > 0 && ` · ${groups.join(', ')}`}
                  </div>
                </div>
                <div className="tpl-item-tools">
                  <button className="icon-btn" onClick={() => setEditing(t)} aria-label="Edit" type="button">
                    <Pencil size={15} />
                  </button>
                  <ConfirmDeleteButton onConfirm={() => api.deleteTemplate(t.id)} label="Delete workout plan" />
                </div>
              </div>
              <div className="caption">
                {t.exercises.map((e) => `${exById.get(e.exercise_id)?.name ?? '?'} ${e.sets}×${e.reps_min}–${e.reps_max}`).join(' · ')}
              </div>
              <button
                className="btn btn-secondary btn-block"
                onClick={async () => {
                  const id = await api.startSession(t.name, todayStr(), t);
                  if (id) onStarted();
                }}
                type="button"
              >
                <Play size={16} /> Start today
              </button>
            </section>
          );
        })
      )}

      <button className="btn btn-primary btn-block" onClick={() => setEditing('new')} type="button">
        <Plus size={16} /> Design a workout
      </button>

      <Presence show={editing !== null}>
        <TemplateEditor
          template={editing === 'new' || editing === null ? null : editing}
          api={api}
          onClose={() => setEditing(null)}
        />
      </Presence>
    </>
  );
}

// ============ Page ============

export function Train({ profile }: { profile: Profile }) {
  const api = useWorkouts();
  const [view, setView] = useState<View>('body');

  return (
    <div className="page">
      <header className="page-header">
        <div className="micro-label">Train</div>
        <h1 className="page-title">Workouts</h1>
      </header>

      <div className="segmented">
        {(['body', 'log', 'plans'] as View[]).map((v) => (
          <button key={v} className={view === v ? 'active' : ''} onClick={() => setView(v)} type="button">
            {v === 'body' ? 'Body' : v === 'log' ? 'Log' : 'Plans'}
          </button>
        ))}
      </div>

      {api.status === 'loading' && <div className="caption center">Loading…</div>}
      {api.status === 'error' && (
        <div className="card empty-state">
          <span>Could not load workouts.</span>
          <button className="btn btn-secondary" onClick={api.refresh} type="button">
            Retry
          </button>
        </div>
      )}
      {api.status === 'needs_migration' && (
        <div className="card empty-state">
          <span>Workouts need a database update.</span>
          <span className="caption">
            Run <code>supabase/migrations/007_add_workouts.sql</code> in the Supabase SQL editor, then reload.
          </span>
        </div>
      )}
      {api.status === 'ready' && (
        <>
          {view === 'body' && <BodyView api={api} />}
          {view === 'log' && <LogView api={api} profile={profile} />}
          {view === 'plans' && <PlansView api={api} onStarted={() => setView('log')} />}
        </>
      )}
    </div>
  );
}
