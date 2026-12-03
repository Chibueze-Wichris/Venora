/**
 * Query-parameter banner: server actions communicate outcomes through
 * `?created=1`, `?uploaded=…`, `?reviewed=…`, `?note=…`, `?error=…`; this
 * renders them. Errors win over notes. Unknown codes stay silent rather
 * than showing raw identifiers.
 */

type Tone = 'good' | 'warn' | 'bad';

const MESSAGES: Record<string, { text: string; tone: Tone }> = {
  created: { text: 'Vendor created. Attach paperwork to start compliance tracking.', tone: 'good' },
  'uploaded:review': { text: 'Document read — confirm the fields in the review queue.', tone: 'warn' },
  'uploaded:pending': { text: 'Document attached. Nothing could be read automatically; it awaits manual review.', tone: 'warn' },
  'reviewed:applied': { text: 'Changes applied — the vendor record is updated.', tone: 'good' },
  'reviewed:rejected': { text: 'Proposal rejected. The document is marked as rejected.', tone: 'warn' },
  manual: { text: 'Manual fields queued for review.', tone: 'good' },
  vendor_added: { text: 'Vendor added. Next, attach a document — or skip ahead.', tone: 'good' },
  document_attached: { text: "Document attached — it's waiting in the review queue.", tone: 'good' },
  invalid_credentials: {
    text: "That didn't work — use any valid email and a password of 6+ characters (demo mode).",
    tone: 'bad',
  },
  profile_incomplete: { text: 'Add your name and workspace name to continue.', tone: 'bad' },
  name_required: { text: 'Vendor name is required.', tone: 'bad' },
  vendor_required: { text: 'Choose a vendor for this document.', tone: 'bad' },
  no_file: { text: 'No file was selected.', tone: 'bad' },
  no_fields: { text: 'Enter at least one field before queueing.', tone: 'bad' },
  missing_proposal: { text: 'That proposal no longer exists.', tone: 'bad' },
  missing_document: { text: 'That document no longer exists.', tone: 'bad' },
  proposal_already_applied: { text: 'This proposal was already applied.', tone: 'bad' },
  vendor_not_found: { text: 'Vendor not found.', tone: 'bad' },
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
  const note = first(params.note);
  const error = first(params.error);

  const raw =
    error ? error :
    created ? 'created' :
    uploaded ? `uploaded:${uploaded}` :
    reviewed ? `reviewed:${reviewed}` :
    manual ? 'manual' :
    note;

  if (!raw) return null;
  const known = MESSAGES[raw];
  const isBadField = raw.startsWith('bad_field_');
  const message =
    known?.text ??
    (isBadField ? 'That value did not parse — check the field and try again.' : undefined);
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