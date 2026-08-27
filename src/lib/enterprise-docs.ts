import type { CompanyKey } from '@/lib/demo-data';

export type AttachmentKind =
  | 'contract_pdf'
  | 'invoice'
  | 'cmr'
  | 'weight_slip'
  | 'customs'
  | 'bank_receipt'
  | 'photo'
  | 'other';

export type AttachmentRecord = {
  id: number;
  entityType: 'contract' | 'party' | 'wagon' | 'arrival' | 'purchase' | 'sale' | 'supplier' | 'customer';
  entityId: number;
  kind: AttachmentKind;
  title: string;
  /** data URL or remote URL — demo uses data URLs / placeholders */
  url: string;
  mime: string;
  size: number;
  company: CompanyKey;
  uploadedAt: string;
  uploadedBy: string;
  notes: string;
};

export const ATTACHMENT_KIND_LABELS: Record<AttachmentKind, { fa: string; en: string }> = {
  contract_pdf: { fa: 'قرارداد PDF', en: 'Contract PDF' },
  invoice: { fa: 'فاکتور', en: 'Invoice' },
  cmr: { fa: 'CMR', en: 'CMR' },
  weight_slip: { fa: 'برگه وزن', en: 'Weight slip' },
  customs: { fa: 'گمرک', en: 'Customs' },
  bank_receipt: { fa: 'رسید بانک', en: 'Bank receipt' },
  photo: { fa: 'عکس', en: 'Photo' },
  other: { fa: 'سایر', en: 'Other' },
};

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'approve'
  | 'cancel'
  | 'payment'
  | 'unload'
  | 'transfer'
  | 'status_change'
  | 'void';

export type AuditEntry = {
  id: number;
  action: AuditAction;
  entityType: string;
  entityId: number;
  entityName: string;
  oldValue?: string;
  newValue?: string;
  userName: string;
  userEmail: string;
  date: string;
  ip?: string;
  device?: string;
  company?: CompanyKey;
};

export type ApprovalKind =
  | 'contract'
  | 'purchase'
  | 'payment'
  | 'expense'
  | 'stock_adjustment'
  | 'cancellation';

export type ApprovalRequest = {
  id: number;
  kind: ApprovalKind;
  entityType: string;
  entityId: number;
  entityName: string;
  requestedBy: string;
  requestedAt: string;
  status: 'pending_approval' | 'approved' | 'rejected';
  decidedBy?: string;
  decidedAt?: string;
  notes: string;
  company: CompanyKey;
};
