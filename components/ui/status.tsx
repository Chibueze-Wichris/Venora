import type { ReactNode } from "react";

/**
 * Status is always colour + icon + text, never colour alone. That rule exists
 * for colour-blind readers; it is enforced here rather than remembered per
 * screen.
 */
export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "verified";

const tones: Record<Tone, { wrap: string; dot: string }> = {
  neutral: { wrap: "bg-surface-raised text-ink-muted border-line", dot: "bg-ink-muted" },
  info: { wrap: "bg-cobalt/10 text-cobalt border-cobalt/25", dot: "bg-cobalt" },
  success: { wrap: "bg-success-tint text-success border-success/25", dot: "bg-success" },
  warning: { wrap: "bg-warning-tint text-warning border-warning/25", dot: "bg-warning" },
  danger: { wrap: "bg-danger-tint text-danger border-danger/25", dot: "bg-danger" },
  verified: {
    wrap: "bg-champagne-tint text-ink border-champagne/50",
    dot: "bg-champagne",
  },
};

export function StatusChip({
  tone = "neutral",
  children,
  icon,
}: {
  tone?: Tone;
  children: ReactNode;
  icon?: ReactNode;
}) {
  const style = tones[tone];
  return (
    <span className={`chip border ${style.wrap}`}>
      {icon ?? <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** The verified badge. Champagne is used here and almost nowhere else. */
export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  return (
    <StatusChip
      tone="verified"
      icon={<Check />}
    >
      {compact ? "Verified" : "Verified by Venora"}
    </StatusChip>
  );
}

export function Check({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={`h-3.5 w-3.5 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 8.5 6.2 11.5 13 4.5" />
    </svg>
  );
}

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: Tone;
  title: string;
  children?: ReactNode;
}) {
  const style = tones[tone];
  return (
    <div className={`rounded-lg border p-4 ${style.wrap}`} role={tone === "danger" ? "alert" : "status"}>
      <p className="flex items-center gap-2 text-sm font-semibold">
        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
        {title}
      </p>
      {/* No opacity here: the tone colour already carries the message, and
          dimming the body copy shaved contrast below AA on the tinted fills. */}
      {children ? <div className="mt-1 text-sm">{children}</div> : null}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-md ${className}`} aria-hidden="true" />;
}
