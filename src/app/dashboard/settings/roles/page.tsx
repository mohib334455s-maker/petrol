'use client';

import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RoleEditorDialog } from '@/components/settings/role-editor-dialog';
import { UserAccessCard } from '@/components/settings/user-access-panel';
import {
  syncRolesToServer,
  syncRoleLoginUsers,
  useCustomRolesStore,
  type CustomRole,
} from '@/lib/custom-roles-store';
import { useAuthStore } from '@/lib/auth-store';
import { moduleKeysForRole } from '@/lib/role-access';
import { useI18n } from '@/lib/i18n/store';

export default function RolesPage() {
  const { tx, locale } = useI18n();
  const role = useAuthStore((s) => s.role);
  const isAdmin = role === 'admin';
  const customRoles = useCustomRolesStore((s) => s.roles);
  const addRole = useCustomRolesStore((s) => s.addRole);
  const updateRole = useCustomRolesStore((s) => s.updateRole);
  const removeRole = useCustomRolesStore((s) => s.removeRole);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<CustomRole | null>(null);

  useEffect(() => {
    if (isAdmin) {
      void syncRolesToServer(customRoles);
      void syncRoleLoginUsers(customRoles);
    }
  }, [customRoles, isAdmin]);

  const openCreate = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const openEdit = (r: CustomRole) => {
    setEditing(r);
    setEditorOpen(true);
  };

  const handleSave = (values: Omit<CustomRole, 'createdAt'>) => {
    if (editing) {
      updateRole(editing.id, values);
    } else {
      addRole(values);
    }
    const roles = useCustomRolesStore.getState().roles;
    void syncRolesToServer(roles);
    void syncRoleLoginUsers(roles);
  };

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-8 text-center">
        <p className="font-bold text-rose-800">
          {tx('فقط ادمین می‌تواند نقش‌ها را مدیریت کند', 'Only admin can manage roles')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('نقش‌ها و دسترسی', 'Roles & access')}
        description={tx(
          'نام نقش، اطلاعات ورود، بخش‌های مجاز و قفل IP — صفحه ورود بدون انتخاب نقش است',
          'Role name, login credentials, sections, and IP lock — login has no role picker'
        )}
        actions={
          <Button onClick={openCreate}>
            <Plus className="ms-2 h-4 w-4" />
            {tx('افزودن نقش', 'Add role')}
          </Button>
        }
      />

      <Card className="border-[var(--accent)]/30 bg-[var(--accent-soft)] shadow-none">
        <CardContent className="flex items-start gap-4 p-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="font-extrabold text-[var(--text-primary)]">{tx('نقش ادمین', 'Admin role')}</p>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {tx(
                'تنها نقش ثابت سیستم — دسترسی کامل، مدیریت کاربران و نقش‌ها',
                'The only fixed system role — full access, users and roles management'
              )}
            </p>
          </div>
        </CardContent>
      </Card>

      <UserAccessCard
        role="admin"
        companyAccess="both"
        title={tx('مدیر سیستم (ادمین)', 'System admin')}
        compact
      />

      <section>
        <h2 className="text-base font-extrabold text-[var(--text-primary)]">
          {tx('نقش‌های سفارشی', 'Custom roles')} ({customRoles.length})
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {tx(
            'هر نقش: بخش‌های مجاز، مفاد و ضرر، محدودیت IP و موبایل',
            'Each role: allowed sections, P&L, IP and mobile restrictions'
          )}
        </p>

        {customRoles.length === 0 ? (
          <Card className="mt-4 rounded-xl border-dashed border-[var(--border)] shadow-none">
            <CardContent className="py-12 text-center">
              <p className="text-sm text-[var(--text-muted)]">
                {tx('هنوز نقش سفارشی نساخته‌اید', 'No custom roles yet')}
              </p>
              <Button className="mt-4" onClick={openCreate}>
                <Plus className="ms-2 h-4 w-4" />
                {tx('اولین نقش', 'First role')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {customRoles.map((r) => (
              <Card key={r.id} className="rounded-xl border-[var(--border)] shadow-none">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-extrabold text-[var(--text-primary)]">{r.name}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)] num">{r.id}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => openEdit(r)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-rose-600"
                        onClick={() => {
                          if (window.confirm(tx('حذف این نقش؟', 'Delete this role?'))) {
                            removeRole(r.id);
                            const roles = useCustomRolesStore.getState().roles;
                            void syncRolesToServer(roles);
                            void syncRoleLoginUsers(roles);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {moduleKeysForRole(r.id, customRoles)
                      .slice(0, 6)
                      .map((k) => (
                        <Badge key={k} variant="muted">
                          {k}
                        </Badge>
                      ))}
                    {moduleKeysForRole(r.id, customRoles).length > 6 ? (
                      <span className="text-[10px] text-[var(--text-muted)]">
                        +{moduleKeysForRole(r.id, customRoles).length - 6}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                    <span
                      className={
                        r.active !== false
                          ? 'rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-bold text-[var(--accent)]'
                          : 'rounded-full bg-[var(--surface-secondary)] px-2 py-0.5 font-bold text-[var(--text-muted)]'
                      }
                    >
                      {r.active !== false ? tx('فعال', 'Active') : tx('غیرفعال', 'Inactive')}
                    </span>
                    {r.loginUsername ? (
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-bold text-indigo-800 num" dir="ltr">
                        @{r.loginUsername}
                      </span>
                    ) : null}
                    {r.profitLoss ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                        P&L
                      </span>
                    ) : null}
                    {r.companyNetworkOnly ? (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 font-bold text-sky-800">
                        {tx('قفل IP', 'IP lock')}
                        {r.allowedCidrs?.length
                          ? ` · ${r.allowedCidrs.length}`
                          : ''}
                      </span>
                    ) : null}
                    {r.blockMobile ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-800">
                        {tx('بدون موبایل', 'No mobile')}
                      </span>
                    ) : null}
                  </div>
                  {r.companyNetworkOnly && r.allowedCidrs?.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5" dir="ltr">
                      {r.allowedCidrs.slice(0, 4).map((ip) => (
                        <span
                          key={ip}
                          className="rounded-md border border-[var(--border)] bg-[var(--surface-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
                        >
                          {ip.endsWith('/32') ? ip.replace(/\/32$/, '') : ip}
                        </span>
                      ))}
                      {r.allowedCidrs.length > 4 ? (
                        <span className="text-[10px] text-[var(--text-muted)]">
                          +{r.allowedCidrs.length - 4}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <RoleEditorDialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        initial={editing}
        onSave={handleSave}
      />
    </div>
  );
}
