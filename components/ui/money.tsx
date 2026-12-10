import { money } from "@/lib/money";

/**
 * The "Calculated by Venora" total.
 *
 * The label is not decoration. A venue types line items; the system adds them
 * up. Saying so, in mono, next to a tabular figure, is the whole honesty claim
 * of the comparison screen in one component.
 */
export function CalculatedTotal({
  pence,
  caption = "Calculated by Venora",
  size = "lg",
}: {
  pence: number;
  caption?: string;
  size?: "md" | "lg";
}) {
  return (
    <span className="inline-flex flex-col items-end">
      <span
        className={`font-mono tabular tracking-tight text-ink ${
          size === "lg" ? "text-3xl md:text-4xl" : "text-xl"
        }`}
      >
        {money(pence)}
      </span>
      <span className="mt-1 text-caption uppercase tracking-widest text-ink-muted">{caption}</span>
    </span>
  );
}

export function PriceLine({
  label,
  pence,
  muted = false,
  strong = false,
}: {
  label: string;
  pence: number;
  muted?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className={muted ? "text-sm text-ink-muted" : "text-sm"}>{label}</span>
      <span
        className={`font-mono tabular ${strong ? "text-base font-medium" : "text-sm"} ${
          muted ? "text-ink-muted" : "text-ink"
        }`}
      >
        {money(pence)}
      </span>
    </div>
  );
}
