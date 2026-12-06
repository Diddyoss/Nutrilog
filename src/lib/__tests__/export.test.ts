import { describe, expect, it } from 'vitest';
import { csvEscape, exportFilename, rangeBounds, toCsv } from '../export';

// 2026-12-06 is a Sunday.
const TODAY = '2026-12-06';

describe('rangeBounds', () => {
  it('single day uses the picked date on both sides', () => {
    expect(rangeBounds('day', TODAY, '2026-11-15')).toEqual({ from: '2026-11-15', to: '2026-11-15' });
  });

  it('this week runs from Monday through today (Sunday = end of ISO week)', () => {
    expect(rangeBounds('week', TODAY, TODAY)).toEqual({ from: '2026-11-30', to: TODAY });
  });

  it('this week on a Monday is just that day', () => {
    expect(rangeBounds('week', '2026-11-30', '2026-11-30')).toEqual({ from: '2026-11-30', to: '2026-11-30' });
  });

  it('month to date starts on the 1st', () => {
    expect(rangeBounds('month', TODAY, TODAY)).toEqual({ from: '2026-12-01', to: TODAY });
  });

  it('last 30 days is inclusive of today (29 days back)', () => {
    expect(rangeBounds('last30', TODAY, TODAY)).toEqual({ from: '2026-11-07', to: TODAY });
  });

  it('last 30 days crosses a year boundary', () => {
    expect(rangeBounds('last30', '2027-01-10', '2027-01-10')).toEqual({ from: '2026-12-12', to: '2027-01-10' });
  });

  it('all time is unbounded', () => {
    expect(rangeBounds('all', TODAY, TODAY)).toEqual({ from: null, to: null });
  });
});

describe('exportFilename', () => {
  it('names a single day by its date', () => {
    expect(exportFilename({ from: '2026-11-15', to: '2026-11-15' }, TODAY)).toBe('nutrilog-2026-11-15.csv');
  });

  it('names a span by both bounds', () => {
    expect(exportFilename({ from: '2026-12-01', to: TODAY }, TODAY)).toBe('nutrilog-2026-12-01_to_2026-12-06.csv');
  });

  it('names all-time exports with the export date', () => {
    expect(exportFilename({ from: null, to: null }, TODAY)).toBe('nutrilog-all-2026-12-06.csv');
  });
});

describe('csvEscape', () => {
  it('passes plain values through and blanks null/undefined', () => {
    expect(csvEscape('Oats')).toBe('Oats');
    expect(csvEscape(240)).toBe('240');
    expect(csvEscape(null)).toBe('');
    expect(csvEscape(undefined)).toBe('');
  });

  it('quotes commas and doubles embedded quotes', () => {
    expect(csvEscape('Bak chor mee, extra noodles')).toBe('"Bak chor mee, extra noodles"');
    expect(csvEscape('6" sub')).toBe('"6"" sub"');
  });

  it('quotes carriage returns as well as newlines', () => {
    expect(csvEscape('a\nb')).toBe('"a\nb"');
    expect(csvEscape('a\rb')).toBe('"a\rb"');
  });
});

describe('toCsv', () => {
  it('emits the header then rows in column order', () => {
    const rows = [
      { name: 'Laksa', kcal: 590 },
      { name: 'Roti, plain', kcal: 300 },
    ];
    expect(toCsv(['name', 'kcal'], rows)).toBe('name,kcal\nLaksa,590\n"Roti, plain",300');
  });

  it('renames header cells without touching row data', () => {
    expect(toCsv(['log_date', 'kcal'], [{ log_date: '2026-12-06', kcal: 1 }], { log_date: 'date' })).toBe(
      'date,kcal\n2026-12-06,1'
    );
  });

  it('emits only the header for no rows', () => {
    expect(toCsv<{ a: number }>(['a'], [])).toBe('a');
  });
});
