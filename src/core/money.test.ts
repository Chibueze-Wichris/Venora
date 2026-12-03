import { describe, expect, it } from 'vitest';
import {
  formatCents,
  parseFirstMoney,
  parseMoneyToCents,
} from './money';

describe('parseMoneyToCents', () => {
  it('parses the shapes that appear in quotes and invoices', () => {
    expect(parseMoneyToCents('£1,234.56')).toBe(123456);
    expect(parseMoneyToCents('1234.56')).toBe(123456);
    expect(parseMoneyToCents('£99')).toBe(9900);
    expect(parseMoneyToCents('1,234')).toBe(123400);
    expect(parseMoneyToCents('£0.5')).toBe(50);
    expect(parseMoneyToCents(12.5)).toBe(1250);
    // $ still parses for pasted input.
    expect(parseMoneyToCents('$1,234.56')).toBe(123456);
  });

  it('rejects malformed amounts instead of guessing', () => {
    expect(parseMoneyToCents('1.234')).toBeNull();
    expect(parseMoneyToCents('£')).toBeNull();
    expect(parseMoneyToCents('abc')).toBeNull();
    expect(parseMoneyToCents('')).toBeNull();
    expect(parseMoneyToCents(null)).toBeNull();
    expect(parseMoneyToCents(undefined)).toBeNull();
  });
});

describe('parseFirstMoney', () => {
  it('finds the first amount in free text', () => {
    expect(parseFirstMoney('Deposit due: £8,762.75 thanks')).toBe(876275);
    expect(parseFirstMoney('Each day £1,000.00')).toBe(100000);
    expect(parseFirstMoney('Total 99.99 GBP')).toBe(9999);
    expect(parseFirstMoney('no money here')).toBeNull();
    expect(parseFirstMoney(null)).toBeNull();
  });
});

describe('formatCents', () => {
  it('renders pence as GBP with thousands separators', () => {
    expect(formatCents(123456)).toBe('£1,234.56');
    expect(formatCents(0)).toBe('£0.00');
    expect(formatCents(-500)).toBe('-£5.00');
    expect(formatCents(100000000)).toBe('£1,000,000.00');
    expect(formatCents(null)).toBe('—');
    expect(formatCents(undefined)).toBe('—');
  });
});