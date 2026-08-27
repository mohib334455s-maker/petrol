'use client';

import { useMemo, useState } from 'react';
import { Copy, Eye } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { SettingsCard, SettingsSection } from '@/components/settings/settings-kit';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/lib/i18n/store';
import { useSettingsPrefsStore } from '@/lib/settings/prefs-store';
import {
  MATRIX_CAPS,
  MATRIX_MODULES,
  ROLE_TEMPLATES,
} from '@/lib/settings/permission-matrix';
import { canPerformAction, type ActionPermission } from '@/lib/action-permissions';
import { cn } from '@/lib/utils';

export default function PermissionMatrixPage() {
  const { tx, locale } = useI18n();
  const [roleId, setRoleId] = useState('manager');
  const setPreviewRole = useSettingsPrefsStore((s) => s.setPreviewRole);
  const previewRole = useSettingsPrefsStore((s) => s.previewRole);
  const template = ROLE_TEMPLATES.find((r) => r.id === roleId) ?? ROLE_TEMPLATES[1];

  const granted = useMemo(() => new Set(template.actions as string[]), [template]);

  const cell = (action?: ActionPermission) => {
    if (!action) return '—';
    if (roleId === 'admin') return '✓';
    return granted.has(action) || canPerformAction(roleId, action) ? '✓' : '';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('ماتریس دسترسی', 'Permission matrix')}
        description={tx(
          'دسترسی‌ها در Backend enforce می‌شوند. Preview as Role فقط UI است — Impersonation نیست.',
          'Permissions are backend-enforced. Preview as Role is UI-only — not impersonation.'
        )}
      />

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold text-[var(--text-muted)]">
            {tx('قالب نقش', 'Role template')}
          </p>
          <Select value={roleId} onChange={(e) => setRoleId(e.target.value)} className="w-48">
            {ROLE_TEMPLATES.map((r) => (
              <option key={r.id} value={r.id}>
                {locale === 'en' ? r.titleEn : r.titleFa}
              </option>
            ))}
          </Select>
        </div>
        <Button
          variant="outline"
          onClick={() => setPreviewRole(previewRole === roleId ? null : roleId)}
        >
          <Eye className="me-1 h-4 w-4" />
          {previewRole === roleId
            ? tx('خروج از Preview', 'Exit preview')
            : tx('Preview as Role', 'Preview as Role')}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            navigator.clipboard.writeText(JSON.stringify(template.actions, null, 2));
          }}
        >
          <Copy className="me-1 h-4 w-4" />
          {tx('کپی قالب', 'Copy template')}
        </Button>
        {previewRole ? (
          <Badge variant="warning">
            Preview: {previewRole}
          </Badge>
        ) : null}
      </div>

      <SettingsSection title={tx('ماتریس ماژول × قابلیت', 'Module × capability')}>
        {/* Desktop table */}
        <div className="hidden overflow-x-auto rounded-xl border border-[var(--border)] md:block">
          <table className="w-full min-w-[900px] text-xs">
            <thead>
              <tr className="border-b bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                <th className="sticky start-0 bg-[var(--surface-secondary)] p-2 text-start">
                  Module
                </th>
                {MATRIX_CAPS.map((c) => (
                  <th key={c} className="p-2 font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRIX_MODULES.map((m) => (
                <tr key={m.id} className="border-b border-[var(--border)]">
                  <td className="sticky start-0 bg-[var(--card-bg)] p-2 font-semibold">
                    {locale === 'en' ? m.titleEn : m.titleFa}
                  </td>
                  {MATRIX_CAPS.map((cap) => {
                    const mark = cell(m.actions[cap]);
                    return (
                      <td
                        key={cap}
                        className={cn(
                          'p-2 text-center',
                          mark === '✓' ? 'bg-emerald-500/10 text-emerald-700' : 'text-[var(--text-muted)]'
                        )}
                      >
                        {mark}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="space-y-3 md:hidden">
          {MATRIX_MODULES.map((m) => (
            <SettingsCard
              key={m.id}
              title={locale === 'en' ? m.titleEn : m.titleFa}
              scope="ROLE"
            >
              <div className="flex flex-wrap gap-1.5">
                {MATRIX_CAPS.filter((c) => cell(m.actions[c]) === '✓').map((c) => (
                  <Badge key={c} variant="success">
                    {c}
                  </Badge>
                ))}
              </div>
            </SettingsCard>
          ))}
        </div>
      </SettingsSection>
    </div>
  );
}
