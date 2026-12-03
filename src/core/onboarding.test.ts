import { describe, expect, it } from 'vitest';
import { checklistComplete, firstBookingChecklist } from './onboarding';

describe('firstBookingChecklist', () => {
  it('offers three steps in ladder order', () => {
    const steps = firstBookingChecklist({ events: 0, enquiries: 0, bookings: 0 });
    expect(steps.map((s) => s.id)).toEqual(['brief', 'enquiry', 'booking']);
    expect(steps.map((s) => s.done)).toEqual([false, false, false]);
  });

  it('marks each rung done from real counts, independently', () => {
    const steps = firstBookingChecklist({ events: 1, enquiries: 0, bookings: 0 });
    expect(steps.map((s) => s.done)).toEqual([true, false, false]);
  });

  it('is complete only when every rung is done', () => {
    const empty = firstBookingChecklist({ events: 0, enquiries: 0, bookings: 0 });
    expect(checklistComplete(empty)).toBe(false);
    const done = firstBookingChecklist({ events: 2, enquiries: 3, bookings: 1 });
    expect(checklistComplete(done)).toBe(true);
  });

  it('points each step somewhere actionable', () => {
    const steps = firstBookingChecklist({ events: 0, enquiries: 0, bookings: 0 });
    expect(steps.every((s) => s.href.startsWith('/'))).toBe(true);
  });
});