/**
 * Field-entry parsing — pure, client-free, unit-testable. Shared by the
 * inline server actions so form values can never drift from the specs the
 * review UI renders (`src/core/field-specs`). Money → integer cents,
 * dates → ISO `yyyy-mm-dd`, everything else → trimmed strings.
 */

import type { DocumentType, ExtractedFields } from '@/core/types';
import { FIELD_SPECS } from '@/core/field-specs';

export interface ParsedEntries {
  fields?: ExtractedFields;
  error?: string;
}

export function parseFieldEntries(
  docType: DocumentType,
  form: FormData,
): ParsedEntries {
  const fields: ExtractedFields = {};
  for (const spec of FIELD_SPECS[docType] ?? []) {
    const raw = form.get(`field:${spec.key}`);
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (spec.kind === 'money') {
      const cents = Math.round(parseFloat(trimmed.replace(/[$,\s]/g, '')) * 100);
      if (!Number.isFinite(cents)) return { error: `bad_field_${spec.key}` };
      fields[spec.key] = cents;
    } else if (spec.kind === 'date') {
      const iso = parseIsoDate(trimmed);
      if (!iso) return { error: `bad_field_${spec.key}` };
      fields[spec.key] = iso;
    } else {
      fields[spec.key] = trimmed;
    }
  }
  return { fields };
}

export function parseIsoDate(input: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return null;
  const date = new Date(`${input}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : input;
}