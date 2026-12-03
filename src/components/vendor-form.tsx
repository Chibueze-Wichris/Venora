'use client';

import { useState } from 'react';
import { createVendorAction } from '@/server/actions';
import { VENDOR_CATEGORIES } from '@/core/types';

/**
 * Vendor intake form. Plain form action (progressive enhancement: works
 * without JS); the pending state is a client nicety.
 */
export function VendorForm() {
  const [pending, setPending] = useState(false);
  return (
    <form
      action={createVendorAction}
      className="card flex flex-col gap-5 p-6"
      onSubmit={() => setPending(true)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="label">Vendor name</span>
          <input
            className="input"
            name="name"
            placeholder="Acme Industrial LLC"
            required
            maxLength={120}
            minLength={2}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Category</span>
          <select className="input" name="category" defaultValue="general">
            {VENDOR_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Contact email</span>
          <input
            className="input"
            name="contactEmail"
            type="email"
            placeholder="ap@acme.example"
            maxLength={160}
          />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="label">Notes</span>
          <textarea
            className="input"
            name="notes"
            rows={3}
            placeholder="What do they supply? Anything compliance-relevant?"
            maxLength={2000}
          />
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? 'Creating…' : 'Add vendor'}
        </button>
        <span className="t-caption text-ink-mute">
          Compliance starts as Incomplete until paperwork is confirmed.
        </span>
      </div>
    </form>
  );
}