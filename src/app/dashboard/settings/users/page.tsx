'use client';

import { Suspense, useMemo, useState } from 'react';
import { LocalizedCrud } from '@/components/shared/localized-crud';
import { ActiveSessionsPanel } from '@/components/settings/active-sessions-panel';
import { PageHeader } from '@/components/shared/page-header';
import {
  SettingsCard,
  SettingsField,
  SettingsSection,
} from '@/components/settings/settings-kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { modules } from '@/lib/modules/catalog';
import { useI18n } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import { useCustomRolesStore } from '@/lib/custom-roles-store';
import { systemRoles } from '@/lib/roles';
import type { CrudModuleConfig } from '@/components/shared/crud-page';

export default function UsersSettingsPage() {
  const { t, tx } = useI18n();
  const role = useAuthStore((s) => s.role);
  const isAdmin = role === 'admin';
  const customRoles = useCustomRolesStore((s) => s.roles);
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forceChange, setForceChange] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const usersModule = useMemo((): CrudModuleConfig => {
    const base = modules.users;
    const roleOptions = [
      { value: 'admin', label: 'مدیر سیستم|System admin' },
      ...systemRoles
        .filter((r) => r.key !== 'admin')
        .map((r) => ({ value: r.key, label: `${r.titleFa}|${r.titleEn}` })),
      ...customRoles.map((r) => ({ value: r.id, label: `${r.name}|${r.name}` })),
    ];

    return {
      ...base,
      fields: base.fields.map((f) =>
        f.key === 'role' ? { ...f, options: roleOptions } : f
      ),
    };
  }, [customRoles]);

  const resetPassword = async () => {
    const res = await fetch('/api/admin/users/security', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reset_password',
        email,
        newPassword: newPassword || undefined,
        forceChange,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'error');
      return;
    }
    setMsg(
      data.temporaryPassword
        ? tx(
            `رمز موقت: ${data.temporaryPassword} — کاربر در ورود بعدی مجبور به تغییر است`,
            `Temp password: ${data.temporaryPassword} — user must change on next login`
          )
        : tx('رمز بازنشانی شد', 'Password reset')
    );
    setNewPassword('');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('کاربران', 'Users')}
        description={tx(
          'کاربر جدید بسازید، نقش سفارشی یا ادمین بدهید، و دسترسی شرکت را تنظیم کنید.',
          'Create users, assign custom or admin roles, and set company access.'
        )}
      />

      {isAdmin ? <ActiveSessionsPanel /> : null}

      {isAdmin ? (
        <SettingsSection title={tx('امنیت حساب‌ها', 'Account security')}>
          <SettingsCard
            title={tx('بازنشانی رمز (Admin)', 'Password reset (Admin)')}
            description={tx(
              'رمز فعلی کاربران هرگز نمایش داده نمی‌شود. فقط Hash در Production و تعیین رمز جدید/موقت.',
              'Current passwords are never shown. Production stores hashes; admin sets a new or temporary password.'
            )}
            scope="SYSTEM"
          >
            <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <SettingsField label={tx('ایمیل / نام کاربری', 'Email / username')}>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} />
              </SettingsField>
              <SettingsField label={tx('رمز جدید (اختیاری)', 'New password (optional)')}>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={tx('خالی = رمز موقت', 'Empty = temporary')}
                />
              </SettingsField>
              <label className="flex items-end gap-2 pb-2 text-sm">
                <input
                  type="checkbox"
                  checked={forceChange}
                  onChange={(e) => setForceChange(e.target.checked)}
                />
                {tx('اجبار تغییر در ورود بعدی', 'Force change on next login')}
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={resetPassword} disabled={!email.trim()}>
                Reset Password
              </Button>
              <Button
                variant="outline"
                disabled={!email.trim()}
                onClick={async () => {
                  await fetch('/api/admin/users/security', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'logout_all', email }),
                  });
                  setMsg(tx('نشست‌ها باطل شد', 'Sessions revoked'));
                }}
              >
                {tx('خروج از همه نشست‌ها', 'Logout all sessions')}
              </Button>
              <Button
                variant="outline"
                disabled={!email.trim()}
                onClick={async () => {
                  await fetch('/api/admin/users/security', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'unlock', email }),
                  });
                  setMsg(tx('قفل برداشته شد', 'Unlocked'));
                }}
              >
                {tx('رفع قفل', 'Unlock')}
              </Button>
            </div>
            {msg ? <p className="text-sm text-[var(--accent)]">{msg}</p> : null}
            </div>
          </SettingsCard>
        </SettingsSection>
      ) : null}

      <Suspense fallback={<div className="p-8 text-sm text-[var(--text-muted)]">{t('loading')}</div>}>
        <LocalizedCrud {...usersModule} />
      </Suspense>
    </div>
  );
}
