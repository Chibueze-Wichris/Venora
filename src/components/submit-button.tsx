'use client';

import { useFormStatus } from 'react-dom';

/**
 * Pending-aware submit button for server-action forms. The only client
 * surface most forms need — everything else stays a server component.
 */
export function SubmitButton({
  children,
  pendingLabel = 'Working…',
  className = 'btn-primary',
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}