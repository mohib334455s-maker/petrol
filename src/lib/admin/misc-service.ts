import { getAdminStore, mutateAdminStore, newId, pushAudit } from '@/lib/admin/file-store';
import type { AdminNote, ReportTemplate, SmsMessage } from '@/lib/admin/types';

export async function listNotes() {
  const store = await getAdminStore();
  return [...store.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
}

export async function upsertNote(
  input: Partial<AdminNote> & { title: string; body: string; createdBy: string },
  userName: string
) {
  return mutateAdminStore((store) => {
    if (input.id) {
      const idx = store.notes.findIndex((n) => n.id === input.id);
      if (idx < 0) throw new Error('یادداشت یافت نشد');
      store.notes[idx] = {
        ...store.notes[idx],
        ...input,
        updatedAt: new Date().toISOString(),
      };
      pushAudit(store, {
        userName,
        action: 'note.update',
        entityType: 'note',
        entityId: input.id,
        entityName: input.title,
      });
      return store.notes[idx];
    }
    const row: AdminNote = {
      id: newId('note'),
      title: input.title,
      body: input.body,
      noteType: input.noteType ?? 'personal',
      relatedEntityType: input.relatedEntityType,
      relatedEntityId: input.relatedEntityId,
      companyKey: input.companyKey,
      pinned: input.pinned ?? false,
      reminderAt: input.reminderAt,
      reminderSent: false,
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.notes.unshift(row);
    pushAudit(store, {
      userName,
      action: 'note.create',
      entityType: 'note',
      entityId: row.id,
      entityName: row.title,
    });
    return row;
  });
}

export async function listSms() {
  const store = await getAdminStore();
  return { messages: store.sms, templates: store.smsTemplates };
}

export async function queueSms(input: Omit<SmsMessage, 'id' | 'status' | 'createdAt'> & { status?: SmsMessage['status'] }) {
  return mutateAdminStore((store) => {
    const row: SmsMessage = {
      ...input,
      id: newId('sms'),
      status: input.status ?? 'queued',
      createdAt: new Date().toISOString(),
      providerResponse: 'Provider not configured — message queued',
    };
    store.sms.unshift(row);
    store.jobs.unshift({
      id: newId('job'),
      jobType: 'sms',
      status: 'queued',
      payload: { smsId: row.id },
      createdBy: input.sentBy,
      createdAt: new Date().toISOString(),
    });
    pushAudit(store, {
      userName: input.sentBy,
      action: 'sms.queue',
      entityType: 'sms',
      entityId: row.id,
      entityName: row.phone,
      newValue: { phone: row.phone, recipientType: row.recipientType },
    });
    return row;
  });
}

export async function listReportTemplates() {
  const store = await getAdminStore();
  return store.reportTemplates;
}

export async function saveReportTemplate(
  input: Omit<ReportTemplate, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'> & {
    id?: string;
    createdBy?: string;
  },
  userName: string
) {
  return mutateAdminStore((store) => {
    if (input.isDefault) {
      store.reportTemplates.forEach((t) => {
        if (t.module === input.module) t.isDefault = false;
      });
    }
    if (input.id) {
      const idx = store.reportTemplates.findIndex((t) => t.id === input.id);
      if (idx < 0) throw new Error('قالب یافت نشد');
      store.reportTemplates[idx] = {
        ...store.reportTemplates[idx],
        ...input,
        updatedAt: new Date().toISOString(),
      };
      pushAudit(store, {
        userName,
        action: 'report_template.update',
        entityType: 'report_template',
        entityId: input.id,
        entityName: input.name,
      });
      return store.reportTemplates[idx];
    }
    const row: ReportTemplate = {
      ...input,
      id: newId('rpt'),
      createdBy: userName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.reportTemplates.unshift(row);
    pushAudit(store, {
      userName,
      action: 'report_template.create',
      entityType: 'report_template',
      entityId: row.id,
      entityName: row.name,
    });
    return row;
  });
}

export async function getGeneralSettings() {
  const store = await getAdminStore();
  return { settings: store.settings, numbering: store.numbering, notificationPrefs: store.notificationPrefs };
}

export async function updateGeneralSettings(
  patch: Partial<{
    settings: Partial<Awaited<ReturnType<typeof getGeneralSettings>>['settings']>;
    numbering: Awaited<ReturnType<typeof getGeneralSettings>>['numbering'];
    notificationPrefs: Record<string, boolean>;
  }>,
  userName: string
) {
  return mutateAdminStore((store) => {
    if (patch.settings) store.settings = { ...store.settings, ...patch.settings };
    if (patch.numbering) store.numbering = patch.numbering;
    if (patch.notificationPrefs) store.notificationPrefs = { ...store.notificationPrefs, ...patch.notificationPrefs };
    pushAudit(store, {
      userName,
      action: 'system_settings.update',
      entityType: 'system_settings',
      entityName: 'General settings',
      newValue: patch,
    });
    return {
      settings: store.settings,
      numbering: store.numbering,
      notificationPrefs: store.notificationPrefs,
    };
  });
}

export async function listAudit(filters: {
  user?: string;
  module?: string;
  action?: string;
  company?: string;
  entity?: string;
  transactionId?: string;
  from?: string;
  to?: string;
}) {
  const store = await getAdminStore();
  return store.audit.filter((a) => {
    if (filters.user && !a.userName.toLowerCase().includes(filters.user.toLowerCase())) return false;
    if (filters.action && !a.action.includes(filters.action)) return false;
    if (filters.company && a.companyKey !== filters.company) return false;
    if (filters.entity && a.entityType !== filters.entity && a.entityId !== filters.entity) return false;
    if (filters.transactionId && a.transactionId !== filters.transactionId) return false;
    if (filters.module && !a.entityType.includes(filters.module) && !a.action.includes(filters.module))
      return false;
    if (filters.from && a.createdAt < filters.from) return false;
    if (filters.to && a.createdAt > filters.to) return false;
    return true;
  });
}
