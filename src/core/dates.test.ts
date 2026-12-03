import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  formatDateLong,
  formatDateShort,
  parseDate,
  parseDateInText,
  todayISO,
} from './dates';

describe('parseDate', () => {
  it('accepts ISO, US, and long/short month-first and day-first forms', () => {
    expect(parseDate('2026-12-31')).toBe('2026-12-31');
    expect(parseDate('12/31/2026')).toBe('2026-12-31');
    expect(parseDate('12/31/26')).toBe('2026-12-31');
    expect(parseDate('December 31, 2026')).toBe('2026-12-31');
    expect(parseDate('Dec 31 2026')).toBe('2026-12-31');
    expect(parseDate('31 December 2026')).toBe('2026-12-31');
    expect(parseDate('  January 5, 2027 ')).toBe('2027-01-05');
  });

  it('rejects malformed and impossible dates', () => {
    expect(parseDate('13/45/2026')).toBeNull();
    expect(parseDate('February 30, 2026')).toBeNull();
    expect(parseDate('2023-02-29')).toBeNull();
    expect(parseDate('not a date')).toBeNull();
    expect(parseDate('')).toBeNull();
    expect(parseDate(null)).toBeNull();
    expect(parseDate(undefined)).toBeNull();
  });

  it('honours leap years', () => {
    expect(parseDate('2024-02-29')).toBe('2024-02-29');
    expect(parseDate('2000-02-29')).toBe('2000-02-29');
    expect(parseDate('1900-02-29')).toBeNull();
  });
});

describe('parseDateInText', () => {
  it('finds an embedded date inside a longer line', () => {
    expect(parseDateInText('Expires on December 31, 2026 please')).toBe(
      '2026-12-31',
    );
    expect(parseDateInText('valid through 01/15/2027 (renewal required)')).toBe(
      '2027-01-15',
    );
    expect(parseDateInText('no dates here')).toBeNull();
  });
});

describe('daysBetween', () => {
  it('counts whole days, signed', () => {
    expect(daysBetween('2026-12-03', '2026-12-03')).toBe(0);
    expect(daysBetween('2026-12-03', '2027-01-01')).toBe(29);
    expect(daysBetween('2026-12-03', '2027-03-13')).toBe(100);
    expect(daysBetween('2026-12-03', '2026-11-23')).toBe(-10);
  });
});

describe('todayISO', () => {
  it('renders a UTC date as yyyy-mm-dd', () => {
    expect(todayISO(new Date(Date.UTC(2026, 11, 3)))).toBe('2026-12-03');
  });
});

describe('format helpers', () => {
  it('formats long and short display dates', () => {
    expect(formatDateLong('2026-12-31')).toBe('December 31, 2026');
    expect(formatDateShort('2026-12-31')).toBe('Dec 31, 2026');
    expect(formatDateLong(null)).toBeNull();
    expect(formatDateShort('garbage')).toBe('garbage');
  });
});