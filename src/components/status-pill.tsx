import type {
  BookingStatus,
  EnquiryStatus,
  EventStatus,
  QuoteStatus,
  VenueKind,
  VenueStatus,
} from '@/core/types';
import {
  BOOKING_STATUS_LABELS,
  ENQUIRY_STATUS_LABELS,
  EVENT_STATUS_LABELS,
  QUOTE_STATUS_LABELS,
  VENUE_KIND_LABELS,
} from '@/core/types';

/**
 * Status pills for the marketplace ladders. Pill classes are the
 * authoritative token vocabulary (AGENTS.md §6); expiry-aware rendering
 * of quotes happens at the call site via `effectiveQuoteStatus`.
 */

const ENQUIRY_PILL: Record<EnquiryStatus, string> = {
  sent: 'pill-indigo',
  quoted: 'pill-warn',
  booked: 'pill-good',
  declined: 'pill-bad',
  withdrawn: 'pill-mute',
};

const QUOTE_PILL: Record<QuoteStatus, string> = {
  draft: 'pill-mute',
  sent: 'pill-indigo',
  accepted: 'pill-good',
  declined: 'pill-bad',
  expired: 'pill-mute',
};

const BOOKING_PILL: Record<BookingStatus, string> = {
  confirmed: 'pill-good',
  cancelled: 'pill-bad',
  completed: 'pill-mute',
};

const EVENT_PILL: Record<EventStatus, string> = {
  draft: 'pill-mute',
  sourcing: 'pill-indigo',
  awarded: 'pill-good',
  closed: 'pill-mute',
};

const VENUE_STATUS_PILL: Record<VenueStatus, string> = {
  live: 'pill-good',
  pending: 'pill-warn',
  archived: 'pill-mute',
};

export function EnquiryPill({ status }: { status: EnquiryStatus }) {
  return <span className={ENQUIRY_PILL[status]}>{ENQUIRY_STATUS_LABELS[status]}</span>;
}

export function QuotePill({ status }: { status: QuoteStatus }) {
  return <span className={QUOTE_PILL[status]}>{QUOTE_STATUS_LABELS[status]}</span>;
}

export function BookingPill({ status }: { status: BookingStatus }) {
  return <span className={BOOKING_PILL[status]}>{BOOKING_STATUS_LABELS[status]}</span>;
}

export function EventPill({ status }: { status: EventStatus }) {
  return <span className={EVENT_PILL[status]}>{EVENT_STATUS_LABELS[status]}</span>;
}

export function VenueStatusPill({ status }: { status: VenueStatus }) {
  return <span className={VENUE_STATUS_PILL[status]}>{status}</span>;
}

export function KindBadge({ kind }: { kind: VenueKind }) {
  return <span className="pill-mute">{VENUE_KIND_LABELS[kind]}</span>;
}