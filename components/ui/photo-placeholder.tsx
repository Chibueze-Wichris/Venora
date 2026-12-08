/**
 * A photo we do not have.
 *
 * Every venue in the demo lacks verified photography. The honest response is a
 * labelled placeholder that says so — not a stock image of a different room, and
 * not a gradient that pretends to be a photograph. When real uploads exist the
 * component gains a `src` branch; the label is what users see until then.
 */
export function PhotoPlaceholder({
  label = "Photo pending verification",
  hint,
  className = "",
  ratio = "aspect-[16/10]",
}: {
  label?: string;
  hint?: string;
  className?: string;
  ratio?: string;
}) {
  return (
    <div
      className={`relative flex ${ratio} w-full flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-surface-raised ${className}`}
      role="img"
      aria-label={label}
    >
      <div className="pointer-events-none absolute inset-0 opacity-[0.5]" aria-hidden="true">
        <div className="absolute inset-x-0 top-1/2 h-px -rotate-[8deg] bg-line" />
        <div className="absolute inset-x-0 top-1/3 h-px rotate-[6deg] bg-line" />
      </div>
      <svg
        viewBox="0 0 24 24"
        className="mb-2 h-7 w-7 text-ink-muted/60"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        aria-hidden="true"
      >
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="8.5" cy="10" r="1.5" />
        <path d="m3 16 5-4 4 3 3-2 6 5" />
      </svg>
      <p className="px-4 text-center text-caption uppercase tracking-widest text-ink-muted">
        {label}
      </p>
      {hint ? <p className="mt-1 px-6 text-center text-caption text-ink-muted/80">{hint}</p> : null}
    </div>
  );
}
