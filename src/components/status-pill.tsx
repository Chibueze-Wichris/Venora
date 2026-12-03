import type {
  ComplianceStatus,
  DocumentStatus,
  DocumentType,
} from '@/core/types';
import {
  COMPLIANCE_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
} from '@/core/types';

const STATUS_CLASS: Record<ComplianceStatus, string> = {
  good: 'pill-good',
  expiring: 'pill-warn',
  action_needed: 'pill-bad',
  incomplete: 'pill-mute',
};

export function StatusPill({ status }: { status: ComplianceStatus }) {
  return (
    <span className={STATUS_CLASS[status]}>
      {COMPLIANCE_STATUS_LABELS[status]}
    </span>
  );
}

const DOC_STATUS_CLASS: Record<DocumentStatus, string> = {
  pending: 'pill-mute',
  review: 'pill-warn',
  accepted: 'pill-good',
  failed: 'pill-bad',
};

const DOC_STATUS_LABEL: Record<DocumentStatus, string> = {
  pending: 'Pending',
  review: 'In review',
  accepted: 'Accepted',
  failed: 'Rejected',
};

export function DocStatusPill({ status }: { status: DocumentStatus }) {
  return <span className={DOC_STATUS_CLASS[status]}>{DOC_STATUS_LABEL[status]}</span>;
}

const DOC_TYPE_SHORT: Record<DocumentType, string> = {
  w9: 'W-9',
  coi: 'COI',
  invoice: 'Invoice',
  bank_letter: 'Bank letter',
  other: 'Other',
};

export function DocTypeBadge({ docType }: { docType: DocumentType }) {
  return (
    <span className="pill-indigo" title={DOCUMENT_TYPE_LABELS[docType]}>
      {DOC_TYPE_SHORT[docType]}
    </span>
  );
}

export function SourceBadge({ source }: { source: 'rules' | 'ai' | 'manual' }) {
  const label =
    source === 'rules' ? 'Rules' : source === 'ai' ? 'AI' : 'Manual';
  return <span className="pill-mute">{label}</span>;
}