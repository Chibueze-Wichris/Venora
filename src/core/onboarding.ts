/**
 * First-booking checklist — the organiser's next-best-action list.
 *
 * Onboarding research (PLAN §12): progress indicators plus a short,
 * self-evident checklist convert better than a tour, and the checklist
 * should retire itself the moment the user has actually done the thing.
 * Pure counts in, steps out — the page never recomputes "what is done".
 */

export interface ChecklistStep {
  id: 'brief' | 'enquiry' | 'booking';
  label: string;
  detail: string;
  href: string;
  done: boolean;
}

export function firstBookingChecklist(counts: {
  events: number;
  enquiries: number;
  bookings: number;
}): ChecklistStep[] {
  return [
    {
      id: 'brief',
      label: 'Brief your first event',
      detail: 'Dates, headcount, budget — one short form.',
      href: '/events/new',
      done: counts.events > 0,
    },
    {
      id: 'enquiry',
      label: 'Send your first enquiry',
      detail: 'Pick a space that fits and send the brief to it.',
      href: '/venues',
      done: counts.enquiries > 0,
    },
    {
      id: 'booking',
      label: 'Accept a quotation',
      detail: 'Compare quotes side by side; accepting books the event.',
      href: '/events',
      done: counts.bookings > 0,
    },
  ];
}

export function checklistComplete(steps: ChecklistStep[]): boolean {
  return steps.every((step) => step.done);
}