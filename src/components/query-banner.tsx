/**
 * Query-parameter banner: server actions communicate outcomes through
 * `?created=1`, `?uploaded=…`, `?reviewed=…`, `?error=…`; this renders
 * them. Unknown codes stay silent rather than showing raw identifiers.
 */

type Tone = 'good' | 'warn' | 'bad';

const MESSAGES: Record<string, { text: string; tone: Tone }> = {
  created: { text: 'Vendor created. Attach paperwork to start compliance tracking.', tone: 'good' },
  'uploaded:review': { text: 'Document read — confirm the fields in the review queue.', tone: 'warn' },
  'uploaded:pending': { text: 'Document attached. Nothing could be read automatically; it awaits manual review.', tone: 'warn' },
  'reviewed:applied': { text: 'Changes applied — the vendor record is updated.', tone: 'good' },
  'reviewed:rejected': { text: 'Proposal rejected. The document is marked as rejected.', tone: 'warn' },
  manual: { text: 'Manual fields queued for review.', tone: 'good' },
  no_file: { text: 'No file was selected.', tone: 'bad' },
  no_fields: { text: 'Enter at least one field before queueing.', tone: 'bad' },
  missing_proposal: { text: 'That proposal no longer exists.', tone: 'bad' },
  missing_document: { text: 'That document no longer exists.', tone: 'bad' },
  proposal_already_applied: { text: 'This proposal was already applied.', tone: 'bad' },
  vendor_not_found: { text: 'Vendor not found.', tone: 'bad' },
  name_required: { text: 'Vendor name is required.', tone: 'bad' },
  create_failed: { text: 'Could not create the vendor.', tone: 'bad' },
  upload_failed: { text: 'Upload failed. Try again.', tone: 'bad' },
  apply_failed: { text: 'Could not apply the review.', tone: 'bad' },
  manual_failed: { text: 'Could not queue the manual fields.', tone: 'bad' },
};

export function QueryBanner({
  params,
}: {
  params: Record<string, string | string[] | undefined>;
}) {
  const first = (v: string | string[] | undefined): string | undefined =>
    Array.isArray(v) ? v[0] : v;

  const created = first(params.created);
  const uploaded = first(params.uploaded);
  const reviewed = first(params.reviewed);
  const manual = first(params.manual);
  const error = first(params.error);

  const raw =
    created ? 'created' :
    uploaded ? `uploaded:${uploaded}` :
    reviewed ? `reviewed:${reviewed}` :
    manual ? 'manual' :
    error;

  if (!raw) return null;
  const known = MESSAGES[raw];
  const isBadField = error?.startsWith('bad_field_') ?? false;
  const message = known?.text ?? (isBadField ? 'That value did not parse — check the field and try again.' : undefined);
  const tone = known?.tone ?? 'bad';
  if (!message) return null;

  const className =
    tone === 'good' ? 'pill-good' : tone === 'warn' ? 'pill-warn' : 'pill-bad';
  return (
    <div role="status" className={`${className} t-body-md px-4 py-2`}>
      {message}
    </div>
  );
}