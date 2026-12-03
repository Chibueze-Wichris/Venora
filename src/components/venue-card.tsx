import Link from 'next/link';
import { formatCents } from '@/core/money';
import type { Venue } from '@/core/types';
import { largestCapacity } from '@/core/venues';
import { KindBadge } from './status-pill';

/**
 * Marketplace venue card — Stripe restraint applied to supply: no
 * photography in the MVP (curated, not crowdsourced), so the card is
 * typographic. Every numeral is tabular; the day rate is the loudest
 * figure, per the brand's financial-signal rule.
 */
export function VenueCard({ venue }: { venue: Venue }) {
  const capacity = largestCapacity(venue);
  return (
    <Link
      href={`/venues/${venue.id}`}
      className="card card-lift group flex flex-col gap-3 p-6 transition-colors hover:border-hairline-input"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="t-heading-sm text-ink group-hover:text-primary">
          {venue.name}
        </h3>
        <KindBadge kind={venue.kind} />
      </div>
      <p className="t-caption text-ink-secondary">{venue.area}, Manchester</p>

      <div className="flex items-baseline justify-between gap-3 border-t border-hairline pt-3">
        <span className="t-caption text-ink-secondary">
          up to{' '}
          <span className="t-body-tabular text-ink">{capacity}</span> delegates
        </span>
        <span className="text-right">
          <span className="t-body-tabular text-ink">
            {formatCents(venue.dayRateCents)}
          </span>
          <span className="t-micro-cap text-ink-secondary"> / day</span>
        </span>
      </div>

      {venue.facilities.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {venue.facilities.slice(0, 3).map((f) => (
            <span key={f} className="pill-mute">
              {f}
            </span>
          ))}
          {venue.facilities.length > 3 && (
            <span className="t-micro-cap self-center text-ink-secondary">
              +{venue.facilities.length - 3} more
            </span>
          )}
        </div>
      )}

      <span className="t-caption mt-auto text-primary">View venue →</span>
    </Link>
  );
}