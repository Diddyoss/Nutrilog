import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayView } from '../components/DayView';
import { CaloriesChart } from '../components/CaloriesChart';
import { PeriodSelector } from '../components/PeriodSelector';
import { WeightChart } from '../components/WeightChart';
import { useWeightLog } from '../hooks/useWeightLog';
import { supabase } from '../lib/supabase';
import { formatShortDate, toDateStr, todayStr, weekdayShort } from '../lib/date';
import {
  burnedByDay,
  currentWeekDates,
  intakeByDay,
  lastNDates,
  netCalorieSeries,
  weekSummary,
} from '../lib/stats';
import type { BurnRow, FoodRow, WeekStats } from '../lib/stats';
import { aggregateWeekly, isWeeklyPeriod, PERIOD_DAYS, type ChartPeriod } from '../lib/trends';
import type { Profile } from '../types';

const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
// The stats fetch must reach back at least to this week's Monday (≤ 6 days).
const MIN_STATS_DAYS = 7;

interface HistoryProps {
  profile: Profile;
  /** The nav + asked to log food — for the selected day while on History. */
  addRequested: boolean;
  onAddHandled: () => void;
}

export function History({ profile, addRequested, onAddHandled }: HistoryProps) {
  const today = todayStr();
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState(today);
  const [loggedDates, setLoggedDates] = useState<Set<string>>(new Set());
  const [weekStats, setWeekStats] = useState<WeekStats | null>(null);
  const [dailyCalories, setDailyCalories] = useState<{ date: string; calories: number }[]>([]);
  const [calPeriod, setCalPeriod] = useState<ChartPeriod>('1M');
  const [weightPeriod, setWeightPeriod] = useState<ChartPeriod>('1M');
  const { weights: dailyWeights } = useWeightLog(PERIOD_DAYS[weightPeriod]);
  // Long periods chart weekly means (sparse: weeks without a weigh-in are skipped).
  const weights = useMemo(
    () =>
      isWeeklyPeriod(weightPeriod)
        ? aggregateWeekly(dailyWeights.map((w) => ({ date: w.log_date, value: w.weight_kg }))).map((w) => ({
            id: `wk-${w.date}`,
            log_date: w.date,
            weight_kg: Math.round(w.value * 10) / 10,
          }))
        : dailyWeights,
    [dailyWeights, weightPeriod]
  );
  const [refreshKey, setRefreshKey] = useState(0);

  const calTarget = profile.calorie_override ?? profile.calorie_target;

  const loadMonth = useCallback(async () => {
    const from = toDateStr(month);
    const to = toDateStr(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    const { data } = await supabase
      .from('food_log')
      .select('log_date')
      .gte('log_date', from)
      .lte('log_date', to);
    setLoggedDates(new Set((data ?? []).map((d: { log_date: string }) => d.log_date)));
  }, [month]);

  // One fetch feeds both the trend chart (selected period) and this week's
  // stats, so the window never shrinks below this week's Monday. Activity is
  // subtracted to match the net calories shown on the ring; it fails soft if
  // the activity table doesn't exist yet. "All" fetches unbounded and charts
  // from the earliest logged day; 3M/All collapse to weekly means.
  const loadStats = useCallback(async () => {
    const periodDays = PERIOD_DAYS[calPeriod];
    const fetchDays = periodDays === null ? null : Math.max(periodDays, MIN_STATS_DAYS);
    const from = fetchDays === null ? null : lastNDates(fetchDays)[0];
    let foodQ = supabase.from('food_log').select('log_date, calories, protein_g');
    let actQ = supabase.from('activity_log').select('log_date, calories_burned');
    if (from) {
      foodQ = foodQ.gte('log_date', from);
      actQ = actQ.gte('log_date', from);
    }
    const [{ data: food }, { data: activity }] = await Promise.all([foodQ, actQ]);
    const intake = intakeByDay((food ?? []) as FoodRow[]);
    const burned = burnedByDay((activity ?? []) as BurnRow[]);
    setWeekStats(weekSummary(intake, burned, currentWeekDates(), calTarget));

    const earliest = [...intake.keys()].sort()[0];
    const spanDays =
      periodDays ?? (earliest ? Math.round((Date.parse(todayStr()) - Date.parse(earliest)) / 86_400_000) + 1 : 0);
    const series = netCalorieSeries(intake, burned, spanDays > 0 ? lastNDates(spanDays) : []);
    setDailyCalories(
      isWeeklyPeriod(calPeriod)
        ? aggregateWeekly(series.map((d) => ({ date: d.date, value: d.calories }))).map((w) => ({
            date: w.date,
            calories: Math.round(w.value),
          }))
        : series
    );
  }, [calTarget, calPeriod]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth, refreshKey]);

  useEffect(() => {
    loadStats();
  }, [loadStats, refreshKey]);

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // Monday-start grid
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const out: (string | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      out.push(toDateStr(new Date(month.getFullYear(), month.getMonth(), d)));
    }
    return out;
  }, [month]);

  const monthLabel = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const isCurrentMonth =
    month.getFullYear() === new Date().getFullYear() && month.getMonth() === new Date().getMonth();

  return (
    <div className="page">
      <header className="page-header">
        <div className="micro-label">History</div>
        <h1 className="page-title">{formatShortDate(selected)}</h1>
      </header>

      <section className="card calendar">
        <div className="cal-header">
          <button
            className="icon-btn"
            aria-label="Previous month"
            type="button"
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
          >
            <ChevronLeft size={18} />
          </button>
          <span className="cal-month">{monthLabel}</span>
          <button
            className="icon-btn"
            aria-label="Next month"
            type="button"
            disabled={isCurrentMonth}
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="cal-grid">
          {DOW.map((d) => (
            <div key={d} className="cal-dow">
              {d}
            </div>
          ))}
          {cells.map((date, i) =>
            date === null ? (
              <div key={`blank-${i}`} />
            ) : (
              <button
                key={date}
                type="button"
                className={`cal-day${date === selected ? ' selected' : ''}${date === today ? ' today' : ''}`}
                disabled={date > today}
                onClick={() => setSelected(date)}
              >
                <span>{parseInt(date.slice(8), 10)}</span>
                {loggedDates.has(date) && <span className="cal-dot" />}
              </button>
            )
          )}
        </div>
      </section>

      <DayView
        key={selected}
        date={selected}
        profile={profile}
        canAdd={selected <= today}
        onChanged={() => setRefreshKey((k) => k + 1)}
        addRequested={addRequested}
        onAddHandled={onAddHandled}
      />

      <section className="card">
        <div className="micro-label">This week</div>
        <div className="summary-grid">
          <div className="summary-stat">
            <div className="summary-value">{weekStats ? weekStats.avgCalories : '—'}</div>
            <div className="micro-label">Avg calories</div>
          </div>
          <div className="summary-stat">
            <div className="summary-value">{weekStats ? `${weekStats.avgProtein}g` : '—'}</div>
            <div className="micro-label">Avg protein</div>
          </div>
          <div className="summary-stat">
            <div className="summary-value">{weekStats?.bestDate ? weekdayShort(weekStats.bestDate) : '—'}</div>
            <div className="micro-label">Best day</div>
          </div>
          <div className="summary-stat">
            <div className="summary-value">{weekStats ? `${weekStats.daysLogged} / 7` : '—'}</div>
            <div className="micro-label">Days logged</div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="micro-label">Net calorie trend</div>
        <PeriodSelector value={calPeriod} onChange={setCalPeriod} />
        <CaloriesChart
          days={dailyCalories}
          target={calTarget}
          rangeLabel={
            isWeeklyPeriod(calPeriod)
              ? `weekly avg · ${dailyCalories.length} wk`
              : `last ${dailyCalories.length} days`
          }
        />
      </section>

      <section className="card">
        <div className="micro-label">Weight trend</div>
        <PeriodSelector value={weightPeriod} onChange={setWeightPeriod} />
        <WeightChart entries={weights} units={profile.units} />
      </section>
    </div>
  );
}
