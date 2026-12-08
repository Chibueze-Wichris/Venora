/**
 * The wire contract, expressed for humans.
 *
 * `schema.d.ts` is generated from the API's own OpenAPI document and is the
 * machine-checked truth. These aliases name the shapes the UI actually uses, so
 * a component imports `Quote` rather than
 * `components["schemas"]["QuoteOut"]`, and a server-side rename surfaces here
 * as a compile error instead of as a runtime undefined.
 */
import type { components } from "./schema";

type Schemas = components["schemas"];

export type Session = Schemas["SessionOut"];
export type VenueSummary = Schemas["VenueSummary"];
export type VenueDetail = Schemas["VenueDetail"];
export type Space = Schemas["SpaceOut"];
export type Match = Schemas["MatchOut"];
export type MatchList = Schemas["MatchListOut"];
export type BriefDraft = Schemas["BriefDraftOut"];
export type BriefFields = Schemas["BriefFields"];
export type Brief = Schemas["BriefOut"];
export type Quote = Schemas["QuoteOut"];
export type QuoteLine = Schemas["QuoteLineOut"];
export type QuoteTotals = Schemas["QuoteTotalsOut"];
export type Booking = Schemas["BookingOut"];
export type Dashboard = Schemas["DashboardOut"];
export type EnquiryCard = Schemas["EnquiryCard"];
export type VenueInbox = Schemas["VenueInboxOut"];
export type VenueEnquiryDetail = Schemas["VenueEnquiryDetail"];
export type VenueSpaces = Schemas["VenueSpacesOut"];
export type VenueQuote = Schemas["VenueQuoteOut"];
export type AdminOverview = Schemas["AdminOut"];
export type VerificationRow = Schemas["VerificationRow"];
export type OnboardingInput = Schemas["OnboardingIn"];
export type BookingInput = Schemas["BookingCreateIn"];
export type QuoteUpsertInput = Schemas["QuoteUpsertIn"];
export type ErrorBody = Schemas["ErrorBody"];

export type Role = "buyer" | "venue_manager" | "admin";
export type Layout = "classroom" | "boardroom" | "theatre" | "banquet" | "u-shape" | "standing";
export type AvailabilityStatus = "available" | "held" | "booked" | "blocked";

export const LAYOUT_LABELS: Record<Layout, string> = {
  classroom: "Classroom",
  boardroom: "Boardroom",
  theatre: "Theatre",
  banquet: "Banquet",
  "u-shape": "U-shape",
  standing: "Standing",
};
