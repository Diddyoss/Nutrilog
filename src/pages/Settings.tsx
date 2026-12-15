import { useState } from 'react';
import { ChevronRight, Download } from 'lucide-react';
import { useToast } from '../components/Toast';
import { useConfirmTap } from '../hooks/useConfirmTap';
import { supabase } from '../lib/supabase';
import { todayStr } from '../lib/date';
import {
  EXPORT_RANGE_LABELS,
  EXPORT_RANGES,
  exportFilename,
  rangeBounds,
  toCsv,
  type ExportRange,
} from '../lib/export';
import { haptic } from '../lib/haptics';
import { formatWeight } from '../lib/units';
import type { FoodEntry, Profile, Units } from '../types';

interface SettingsPageProps {
  profile: Profile;
  onUpdateProfile: (patch: Partial<Profile>) => Promise<boolean>;
  /** Profile lives under Settings since Train took its nav slot. */
  onOpenProfile: () => void;
}

const EXPORT_COLUMNS = [
  'log_date',
  'meal',
  'food_name',
  'serving_size',
  'calories',
  'protein_g',
  'carbs_g',
  'fat_g',
  'source',
  'logged_at',
] as const satisfies readonly (keyof FoodEntry)[];
// log_date is published as "date" — the header earlier exports used.

export function SettingsPage({ profile, onUpdateProfile, onOpenProfile }: SettingsPageProps) {
  const [override, setOverride] = useState(
    profile.calorie_override !== null ? String(profile.calorie_override) : ''
  );
  const [exporting, setExporting] = useState(false);
  const [exportRange, setExportRange] = useState<ExportRange>('month');
  const [exportDay, setExportDay] = useState(todayStr);
  const { toast } = useToast();

  const setUnits = (units: Units) => {
    if (units !== profile.units) onUpdateProfile({ units });
  };

  const saveOverride = async () => {
    const trimmed = override.trim();
    if (!trimmed) {
      if (profile.calorie_override !== null) {
        const ok = await onUpdateProfile({ calorie_override: null });
        if (ok) toast('Using calculated target');
      }
      return;
    }
    const v = parseInt(trimmed, 10);
    if (!Number.isFinite(v) || v < 800 || v > 10000) {
      toast('Enter a target between 800 and 10000 kcal');
      return;
    }
    if (v !== profile.calorie_override) {
      const ok = await onUpdateProfile({ calorie_override: v });
      if (ok) toast('Calorie target updated');
    }
  };

  const { armed: resetArmed, tap: tapReset } = useConfirmTap(async () => {
    const { error } = await supabase.from('food_log').delete().eq('log_date', todayStr());
    toast(error ? 'Could not reset log' : "Today's log cleared");
  });

  const exportCsv = async () => {
    const today = todayStr();
    const bounds = rangeBounds(exportRange, today, exportDay);
    setExporting(true);
    let query = supabase
      .from('food_log')
      .select(EXPORT_COLUMNS.join(', '))
      .order('log_date', { ascending: true })
      .order('logged_at', { ascending: true });
    if (bounds.from) query = query.gte('log_date', bounds.from);
    if (bounds.to) query = query.lte('log_date', bounds.to);
    const { data, error } = await query;
    setExporting(false);

    if (error) {
      toast('Export failed');
      return;
    }
    const rows = (data ?? []) as unknown as Pick<FoodEntry, (typeof EXPORT_COLUMNS)[number]>[];
    if (rows.length === 0) {
      toast('Nothing logged in that range');
      return;
    }

    const blob = new Blob([toCsv(EXPORT_COLUMNS, rows, { log_date: 'date' })], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFilename(bounds, today);
    a.click();
    // Revoking synchronously can cancel the download in some browsers.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    haptic('success');
    toast(`Exported ${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}`);
  };

  return (
    <div className="page">
      <header className="page-header">
        <div className="micro-label">Settings</div>
        <h1 className="page-title">Preferences</h1>
      </header>

      <button className="card settings-link" onClick={onOpenProfile} type="button">
        <span className="settings-link-text">
          <span className="entry-name">Profile</span>
          <span className="entry-meta">
            {profile.name ? `${profile.name} · ` : ''}
            {formatWeight(profile.weight_kg, profile.units)} · weight log and targets
          </span>
        </span>
        <ChevronRight size={18} className="muted" />
      </button>

      <section className="card">
        <div className="field">
          <label className="field-label">Units</label>
          <div className="segmented">
            <button
              type="button"
              className={profile.units === 'metric' ? 'active' : ''}
              onClick={() => setUnits('metric')}
            >
              Metric
            </button>
            <button
              type="button"
              className={profile.units === 'imperial' ? 'active' : ''}
              onClick={() => setUnits('imperial')}
            >
              Imperial
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="field">
          <label className="field-label">Daily calorie goal override</label>
          <div className="manual-row">
            <input
              className="input"
              type="number"
              inputMode="numeric"
              placeholder={`Calculated: ${profile.calorie_target} kcal`}
              value={override}
              onChange={(e) => setOverride(e.target.value)}
            />
            <button className="btn btn-primary" onClick={saveOverride} type="button">
              Save
            </button>
          </div>
          <p className="caption muted">Leave empty to use your calculated target.</p>
        </div>
      </section>

      <section className="card">
        <div className="micro-label">Day progress ring</div>
        <div className="grid-2">
          <div className="field">
            <label className="field-label">Wake time</label>
            <input
              className="input"
              type="time"
              value={profile.wake_time}
              onChange={(e) => onUpdateProfile({ wake_time: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label">Sleep time</label>
            <input
              className="input"
              type="time"
              value={profile.sleep_time}
              onChange={(e) => onUpdateProfile({ sleep_time: e.target.value })}
            />
          </div>
        </div>
      </section>

      <section className="card">
        <div className="micro-label">Data</div>
        <button
          className={`btn ${resetArmed ? 'btn-primary' : 'btn-secondary'} btn-block`}
          onClick={tapReset}
          type="button"
        >
          {resetArmed ? "Tap again to clear today's log" : "Reset today's log"}
        </button>
      </section>

      <section className="card">
        <div className="field">
          <label className="field-label">Export food log as CSV</label>
          <div className="segmented wrap">
            {EXPORT_RANGES.map((r) => (
              <button
                key={r}
                type="button"
                className={exportRange === r ? 'active' : ''}
                onClick={() => setExportRange(r)}
              >
                {EXPORT_RANGE_LABELS[r]}
              </button>
            ))}
          </div>
        </div>
        {exportRange === 'day' && (
          <div className="field">
            <label className="field-label">Date</label>
            <input
              className="input"
              type="date"
              max={todayStr()}
              value={exportDay}
              onChange={(e) => e.target.value && setExportDay(e.target.value)}
            />
          </div>
        )}
        <button className="btn btn-secondary btn-block" onClick={exportCsv} disabled={exporting} type="button">
          <Download size={16} />
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </section>
    </div>
  );
}
