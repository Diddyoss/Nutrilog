/** CSV export: date-range presets and serialization. Pure — no clock reads, no I/O. */

export type ExportRange = 'day' | 'week' | 'month' | 'last30' | 'all';

export const EXPORT_RANGES: ExportRange[] = ['day', 'week', 'month', 'last30', 'all'];

export const EXPORT_RANGE_LABELS: Record<ExportRange, string> = {
  day: 'Single day',
  week: 'This week',
  month: 'Month to date',
  last30: 'Last 30 days',
  all: 'All time',
};

/** Inclusive YYYY-MM-DD bounds; null = unbounded on that side. */
export interface DateBounds {
  from: string | null;
  to: string | null;
}

/** Shift a YYYY-MM-DD key by whole days (UTC math, so no DST/timezone drift). */
function shiftDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Resolve a preset to inclusive date bounds. `today` is the user's local
 * date key (pass `todayStr()`); `day` is the picked date for the 'day'
 * preset. Weeks start Monday, matching the History calendar.
 */
export function rangeBounds(range: ExportRange, today: string, day: string): DateBounds {
  switch (range) {
    case 'day':
      return { from: day, to: day };
    case 'week': {
      const dow = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7; // Mon=0
      return { from: shiftDays(today, -dow), to: today };
    }
    case 'month':
      return { from: today.slice(0, 8) + '01', to: today };
    case 'last30':
      return { from: shiftDays(today, -29), to: today };
    case 'all':
      return { from: null, to: null };
  }
}

/** Filename stem describing the bounds, e.g. "2026-12-01_to_2026-12-06". */
export function exportFilename(bounds: DateBounds, today: string): string {
  if (bounds.from === null) return `nutrilog-all-${today}.csv`;
  if (bounds.from === bounds.to) return `nutrilog-${bounds.from}.csv`;
  return `nutrilog-${bounds.from}_to_${bounds.to}.csv`;
}

/** RFC 4180 field escaping: quote when the value holds a comma, quote, CR or LF. */
export function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Header row + one line per record, fields in `columns` order. `headers`
 * renames columns in the header row (keeps exported files stable when a
 * DB column name differs from the published CSV header).
 */
export function toCsv<T extends object>(
  columns: readonly (keyof T & string)[],
  rows: T[],
  headers: Partial<Record<keyof T & string, string>> = {}
): string {
  const head = columns.map((c) => csvEscape(headers[c] ?? c)).join(',');
  const lines = rows.map((r) => columns.map((c) => csvEscape(r[c])).join(','));
  return [head, ...lines].join('\n');
}
