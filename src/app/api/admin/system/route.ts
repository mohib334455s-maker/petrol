import { NextRequest, NextResponse } from 'next/server';
import { localizedJsonError, LocalizedApiError } from '@/lib/i18n/api-errors';
import { requireApiUser } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { getSystemHealth } from '@/lib/admin/system-health';
import {
  getGeneralSettings,
  listNotes,
  listReportTemplates,
  listSms,
  queueSms,
  saveReportTemplate,
  updateGeneralSettings,
  upsertNote,
} from '@/lib/admin/misc-service';
import { getAdminStore } from '@/lib/admin/file-store';

function userName(user: { fullName?: string; email?: string }) {
  return user.fullName || user.email || 'user';
}

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    const kind = new URL(request.url).searchParams.get('kind') || 'health';
    if (kind === 'health') {
      requireActionPermission(user.role, 'system_settings.manage');
      return NextResponse.json(await getSystemHealth());
    }
    if (kind === 'notes') {
      return NextResponse.json({ notes: await listNotes() });
    }
    if (kind === 'sms') {
      requireActionPermission(user.role, 'sms.send');
      return NextResponse.json(await listSms());
    }
    if (kind === 'reports') {
      requireActionPermission(user.role, 'report_template.manage');
      return NextResponse.json({ templates: await listReportTemplates() });
    }
    if (kind === 'settings') {
      requireActionPermission(user.role, 'system_settings.manage');
      return NextResponse.json(await getGeneralSettings());
    }
    if (kind === 'jobs') {
      requireActionPermission(user.role, 'system_settings.manage');
      const store = await getAdminStore();
      return NextResponse.json({ jobs: store.jobs });
    }
    throw new LocalizedApiError(500, {
      code: 'INVALID_KIND',
      messageFa: 'kind نامعتبر',
      messageEn: 'Invalid kind',
    });
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    const body = (await request.json()) as {
      kind: string;
      note?: Parameters<typeof upsertNote>[0];
      sms?: Parameters<typeof queueSms>[0];
      template?: Parameters<typeof saveReportTemplate>[0];
      settings?: Parameters<typeof updateGeneralSettings>[0];
    };
    const name = userName(user);

    if (body.kind === 'note') {
      const note = await upsertNote(body.note!, name);
      return NextResponse.json({ note });
    }
    if (body.kind === 'sms') {
      requireActionPermission(user.role, 'sms.send');
      const sms = await queueSms({ ...body.sms!, sentBy: name });
      return NextResponse.json({ sms });
    }
    if (body.kind === 'report') {
      requireActionPermission(user.role, 'report_template.manage');
      const template = await saveReportTemplate(body.template!, name);
      return NextResponse.json({ template });
    }
    if (body.kind === 'settings') {
      requireActionPermission(user.role, 'system_settings.manage');
      const data = await updateGeneralSettings(body.settings ?? {}, name);
      return NextResponse.json(data);
    }
    throw new LocalizedApiError(500, {
      code: 'INVALID_KIND',
      messageFa: 'kind نامعتبر',
      messageEn: 'Invalid kind',
    });
  } catch (err) {
    return localizedJsonError(err);
  }
}
