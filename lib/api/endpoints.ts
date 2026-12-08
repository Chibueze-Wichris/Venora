/**
 * One typed function per endpoint. Components call these, never `fetch`.
 */
import type {
  AdminOverview,
  Booking,
  BookingInput,
  Brief,
  BriefDraft,
  BriefFields,
  Dashboard,
  Match,
  OnboardingInput,
  Quote,
  QuoteUpsertInput,
  Session,
  VenueDetail,
  VenueEnquiryDetail,
  VenueInbox,
  VenueSpaces,
  VenueSummary,
  VerificationRow,
} from "./types";
import { api } from "./client";

export type QuoteComparison = {
  quotes: Quote[];
  request_title: string;
  request_id: string;
  event_date: string | null;
};

export const endpoints = {
  session: () => api.get<Session>("/session"),
  onboard: (input: OnboardingInput) => api.post<Session>("/onboarding", input),

  venues: (params?: { layout?: string; min_capacity?: number; budget_pence?: number }) => {
    const query = new URLSearchParams();
    if (params?.layout) query.set("layout", params.layout);
    if (params?.min_capacity) query.set("min_capacity", String(params.min_capacity));
    if (params?.budget_pence) query.set("budget_pence", String(params.budget_pence));
    const suffix = query.size ? `?${query}` : "";
    return api.get<{ venues: VenueSummary[]; total: number }>(`/venues${suffix}`);
  },
  venue: (id: string) => api.get<VenueDetail>(`/venues/${id}`),

  parseBrief: (text: string) => api.post<BriefDraft>("/briefs/parse", { text }),
  matchVenues: (input: {
    headcount: number;
    layout: string;
    budget_pence?: number | null;
    accessibility_required?: boolean;
    breakout_rooms?: number;
    catering?: string | null;
    av?: string[];
  }) => api.post<{ matches: Match[]; relaxed: boolean }>("/briefs/match", input),
  createBrief: (input: {
    title: string;
    fields: BriefFields;
    brief_text: string;
    venue_ids: string[];
  }) => api.post<{ id: string; status: string; venues: number }>("/briefs", input),
  briefs: () => api.get<{ briefs: Brief[] }>("/briefs"),
  quotes: (requestId: string) => api.get<QuoteComparison>(`/briefs/${requestId}/quotes`),
  quote: (id: string) => api.get<Quote>(`/quotes/${id}`),

  bookings: () => api.get<{ bookings: Booking[] }>("/bookings"),
  book: (input: BookingInput) => api.post<Booking>("/bookings", input),
  confirmBooking: (id: string) => api.post<Booking>(`/bookings/${id}/confirm`),
  cancelBooking: (id: string) => api.post<Booking>(`/bookings/${id}/cancel`),

  dashboard: () => api.get<Dashboard>("/dashboard"),

  inbox: () => api.get<VenueInbox>("/console/inbox"),
  venueBookings: () => api.get<{ bookings: Booking[] }>("/console/bookings"),
  enquiry: (id: string) => api.get<VenueEnquiryDetail>(`/console/enquiries/${id}`),
  spaces: () => api.get<VenueSpaces>(`/console/spaces`),
  saveQuote: (id: string, input: QuoteUpsertInput) =>
    api.put<{ proposal_id: string; sent: boolean; detail: VenueEnquiryDetail }>(
      `/console/enquiries/${id}/quote`,
      input,
    ),
  nudge: (id: string) => api.post<{ enquiry_id: string; nudged_at: string }>(`/console/enquiries/${id}/nudge`),

  admin: () => api.get<AdminOverview>("/admin"),
  verifyVenue: (id: string) => api.post<VerificationRow & { verified_at?: string | null }>(`/admin/venues/${id}/verify`),
  tickCheck: (venueId: string, key: string, passed = true) =>
    api.post<{ venue_id: string; check_key: string; passed: boolean }>(
      `/admin/venues/${venueId}/checks/${key}?passed=${passed}`,
    ),
};
