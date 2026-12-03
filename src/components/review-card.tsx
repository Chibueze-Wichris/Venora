import type {
  DocumentType,
  ExtractionProposal,
  VendorDocument,
} from '@/core/types';
import { FIELD_SPECS, inputValueFor } from '@/core/field-specs';
import { applyReviewAction, createManualProposalAction } from '@/server/actions';
import { DocStatusPill, DocTypeBadge, SourceBadge } from './status-pill';

/**
 * One card in the review queue: document identity, the proposal's fields
 * as editable inputs (rendered from the shared field specs), Apply /
 * Reject actions, and a manual-entry escape hatch for unreadable scans.
 * Server component — the action handlers are the plain server actions
 * from `src/server/actions`.
 */
export function ReviewCard({
  vendorName,
  vendorId,
  document,
  proposal,
}: {
  vendorName: string;
  vendorId: string;
  document: VendorDocument;
  proposal: ExtractionProposal | null;
}) {
  const docType = document.docType as DocumentType;
  const specs = FIELD_SPECS[docType] ?? [];
  const apply = applyReviewAction.bind(null);
  const queueManual = createManualProposalAction.bind(null);

  return (
    <article id={`doc-${document.id}`} className="card flex flex-col gap-4 p-6">
      <header className="flex flex-wrap items-center gap-2">
        <DocTypeBadge docType={docType} />
        <h3 className="t-heading-sm text-ink">{document.title}</h3>
        <DocStatusPill status={document.status} />
        <span className="t-caption text-ink-mute">
          {vendorName} ·{' '}
          <a className="text-primary hover:underline" href={`/vendors/${vendorId}`}>
            open vendor
          </a>
        </span>
        <a
          className="t-caption ml-auto text-primary hover:underline"
          href={`/api/documents/${document.id}/file`}
        >
          View file
        </a>
      </header>

      {!proposal && (
        <p className="t-body-md text-ink-mute">
          Nothing could be read from this document (image scan, or an
          unsupported format). Enter the fields by hand — the record only
          changes when you queue it.
        </p>
      )}

      {proposal && (
        <>
          <div className="flex items-center gap-2">
            <SourceBadge source={proposal.source} />
            <span className="t-caption text-ink-mute">
              confidence {Math.round(proposal.confidence * 100)}%
            </span>
          </div>
          {proposal.notes.length > 0 && (
            <ul className="t-caption text-ink-mute">
              {proposal.notes.map((note, i) => (
                <li key={i}>· {note}</li>
              ))}
            </ul>
          )}
        </>
      )}

      {specs.length === 0 ? (
        proposal ? (
          <p className="t-caption text-ink-mute">
            No structured fields apply to this document type — reject it to
            archive, or keep it as reference.
          </p>
        ) : null
      ) : proposal ? (
        <>
          <form action={apply} className="flex flex-col gap-4">
            <input type="hidden" name="proposalId" value={proposal.id} />
            <input type="hidden" name="accept" value="1" />
            <div className="grid gap-3 sm:grid-cols-2">
              {specs.map((spec) => (
                <label key={spec.key} className="flex flex-col gap-1">
                  <span className="label">
                    {spec.label}
                    {spec.primary ? '' : (
                      <span className="text-ink-mute"> (optional)</span>
                    )}
                  </span>
                  <input
                    className="input"
                    name={`field:${spec.key}`}
                    defaultValue={inputValueFor(proposal.fields, spec)}
                    placeholder={spec.placeholder ?? '—'}
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" className="btn-primary">
                Apply changes
              </button>
              <span className="t-caption text-ink-mute">
                Edits override the proposal — the record stores what you see.
              </span>
            </div>
          </form>
          <form action={apply}>
            <input type="hidden" name="proposalId" value={proposal.id} />
            <input type="hidden" name="accept" value="0" />
            <button type="submit" className="btn-danger">
              Reject proposal
            </button>
          </form>
        </>
      ) : specs.length > 0 ? (
        <form action={queueManual} className="flex flex-col gap-4">
          <input type="hidden" name="documentId" value={document.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            {specs.map((spec) => (
              <label key={spec.key} className="flex flex-col gap-1">
                <span className="label">{spec.label}</span>
                <input
                  className="input"
                  name={`field:${spec.key}`}
                  placeholder={spec.placeholder ?? '—'}
                />
              </label>
            ))}
          </div>
          <button type="submit" className="btn-primary">
            Queue for review
          </button>
        </form>
      ) : null}
    </article>
  );
}