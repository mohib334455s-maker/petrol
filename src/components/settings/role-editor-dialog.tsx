'use client';

import { useMemo, useState } from 'react';
import { Plus, Shield, Smartphone, X } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/lib/i18n/store';
import { navModules } from '@/lib/navigation';
import type { NavKey } from '@/lib/i18n/messages';
import type { CustomRole } from '@/lib/custom-roles-store';
import { DEFAULT_COMPANY_CIDRS, normalizeIpOrCidr } from '@/lib/network-access';
import { cn } from '@/lib/utils';
import { SettingsCard, SettingsField, SettingsSection } from '@/components/settings/settings-kit';

const EXTRA_PAGE_KEYS: NavKey[] = ['profitLoss', 'users', 'roles', 'executive', 'aging'];

function isValidIpOrCidr(value: string) {
  const n = normalizeIpOrCidr(value);
  const [ip, bits] = n.split('/');
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return false;
  }
  if (bits == null) return true;
  const b = Number(bits);
  return !Number.isNaN(b) && b >= 0 && b <= 32;
}

export function RoleEditorDialog({
  open,
  onClose,
  initial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  initial?: CustomRole | null;
  onSave: (values: Omit<CustomRole, 'createdAt'>) => void;
}) {
  const { tn, tx, t } = useI18n();
  const [name, setName] = useState('');
  const [moduleKeys, setModuleKeys] = useState<NavKey[]>([]);
  const [deniedChildren, setDeniedChildren] = useState<NavKey[]>([]);
  const [profitLoss, setProfitLoss] = useState(false);
  const [companyNetworkOnly, setCompanyNetworkOnly] = useState(false);
  const [blockMobile, setBlockMobile] = useState(false);
  const [ipList, setIpList] = useState<string[]>([...DEFAULT_COMPANY_CIDRS]);
  const [ipDraft, setIpDraft] = useState('');
  const [ipError, setIpError] = useState('');
  const [active, setActive] = useState(true);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginFullName, setLoginFullName] = useState('');
  const [loginCompanyAccess, setLoginCompanyAccess] = useState<'arya' | 'turkmen' | 'both'>('arya');
  const [loginError, setLoginError] = useState('');
  const [source, setSource] = useState({ open, initial });

  const topModules = useMemo(
    () => navModules.filter((m) => m.key !== 'dashboard'),
    []
  );

  if (source.open !== open || source.initial !== initial) {
    setSource({ open, initial });
    if (open) {
    setName(initial?.name ?? '');
    setModuleKeys(initial?.moduleKeys ?? ['dashboard', 'sales', 'customers']);
    setDeniedChildren(initial?.deniedChildren ?? []);
    setProfitLoss(initial?.profitLoss ?? false);
    setCompanyNetworkOnly(initial?.companyNetworkOnly ?? false);
    setBlockMobile(initial?.blockMobile ?? false);
    setIpList(initial?.allowedCidrs?.length ? [...initial.allowedCidrs] : [...DEFAULT_COMPANY_CIDRS]);
    setIpDraft('');
    setIpError('');
    setActive(initial?.active ?? true);
    setLoginUsername(initial?.loginUsername ?? '');
    setLoginPassword(initial?.loginPassword ?? '');
    setLoginFullName(initial?.loginFullName ?? '');
    setLoginCompanyAccess(initial?.loginCompanyAccess ?? 'arya');
    setLoginError('');
    }
  }

  const toggleModule = (key: NavKey) => {
    setModuleKeys((cur) =>
      cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]
    );
  };

  const toggleDenied = (key: NavKey) => {
    setDeniedChildren((cur) =>
      cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]
    );
  };

  const addIp = () => {
    const raw = ipDraft.trim();
    if (!raw) return;
    if (!isValidIpOrCidr(raw)) {
      setIpError(
        tx(
          'فرمت معتبر نیست — مثلاً 192.168.1.25 یا 192.168.1.0/24',
          'Invalid format — e.g. 192.168.1.25 or 192.168.1.0/24'
        )
      );
      return;
    }
    const normalized = normalizeIpOrCidr(raw);
    if (ipList.includes(normalized) || ipList.includes(raw)) {
      setIpError(tx('این آدرس قبلاً اضافه شده', 'Already in the list'));
      return;
    }
    setIpList((cur) => [...cur, normalized]);
    setIpDraft('');
    setIpError('');
  };

  const removeIp = (value: string) => {
    setIpList((cur) => cur.filter((x) => x !== value));
  };

  const handleSave = () => {
    if (!name.trim()) return;
    if (companyNetworkOnly && ipList.length === 0) {
      setIpError(
        tx(
          'حداقل یک IP یا محدوده برای این نقش لازم است',
          'Add at least one IP or range for this role'
        )
      );
      return;
    }
    if (active) {
      if (!loginUsername.trim() || loginUsername.trim().length < 3) {
        setLoginError(
          tx('نام کاربری ورود حداقل ۳ حرف لازم است', 'Login username needs at least 3 characters')
        );
        return;
      }
      if (!loginPassword || loginPassword.length < 4) {
        setLoginError(
          tx('رمز عبور حداقل ۴ کاراکتر باشد', 'Password must be at least 4 characters')
        );
        return;
      }
      if (!loginFullName.trim()) {
        setLoginError(tx('نام کامل کاربر ورود الزامی است', 'Full name for login user is required'));
        return;
      }
    }
    setLoginError('');
    onSave({
      id: initial?.id ?? '',
      name: name.trim(),
      moduleKeys: moduleKeys.includes('dashboard') ? moduleKeys : ['dashboard', ...moduleKeys],
      deniedChildren,
      profitLoss,
      companyNetworkOnly,
      blockMobile,
      allowedCidrs: ipList.map(normalizeIpOrCidr),
      active,
      loginUsername: loginUsername.trim().toLowerCase(),
      loginPassword,
      loginFullName: loginFullName.trim(),
      loginCompanyAccess,
    });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        initial
          ? tx('ویرایش نقش', 'Edit role')
          : tx('افزودن نقش جدید', 'Add new role')
      }
      size="xl"
    >
      <div className="space-y-6">
        <SettingsField label={tx('نام نقش', 'Role name')}>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tx('مثلاً: حسابدار گدام', 'e.g. Warehouse accountant')}
          />
        </SettingsField>

        <SettingsCard
          title={tx('فعال‌سازی و اطلاعات ورود', 'Activation & login credentials')}
          description={tx(
            'با فعال کردن نقش، باید نام کاربری و رمز ورود همان نقش را تعریف کنید',
            'When the role is active, you must set its login username and password'
          )}
          scope="SYSTEM"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold">
              <input
                type="checkbox"
                className="accent-[var(--accent)]"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              {active ? tx('فعال', 'Active') : tx('غیرفعال', 'Inactive')}
            </label>
          </div>

          {active ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <Label>{tx('نام کاربری ورود', 'Login username')} *</Label>
                <Input
                  dir="ltr"
                  className="text-left"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="accountant1"
                  autoComplete="off"
                />
              </div>
              <div>
                <Label>{tx('رمز عبور', 'Password')} *</Label>
                <Input
                  type="password"
                  dir="ltr"
                  className="text-left"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </div>
              <div>
                <Label>{tx('نام کامل کاربر', 'Full name')} *</Label>
                <Input
                  value={loginFullName}
                  onChange={(e) => setLoginFullName(e.target.value)}
                  placeholder={tx('مثلاً: احمد کریمی', 'e.g. Ahmad Karimi')}
                />
              </div>
              <div>
                <Label>{tx('دسترسی شرکت', 'Company access')}</Label>
                <select
                  className="mt-1 flex h-10 w-full rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm"
                  value={loginCompanyAccess}
                  onChange={(e) =>
                    setLoginCompanyAccess(e.target.value as 'arya' | 'turkmen' | 'both')
                  }
                >
                  <option value="arya">{t('companyArya')}</option>
                  <option value="turkmen">{t('companyTurkmen')}</option>
                  <option value="both">{tx('هر دو', 'Both')}</option>
                </select>
              </div>
              {loginError ? (
                <p className="sm:col-span-2 text-xs font-medium text-rose-600">{loginError}</p>
              ) : (
                <p className="sm:col-span-2 text-[11px] text-[var(--text-muted)]">
                  {tx(
                    'این کاربر می‌تواند با همین نام کاربری/رمز وارد سیستم شود و نقش بالا را داشته باشد.',
                    'This user can sign in with these credentials and receive this role.'
                  )}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-3 text-xs text-amber-700">
              {tx(
                'نقش غیرفعال است — ورود با این نقش ممکن نیست تا دوباره فعال شود.',
                'Role is inactive — login with this role is disabled until re-activated.'
              )}
            </p>
          )}
        </SettingsCard>

        <SettingsSection
          title={tx('دسترسی به بخش‌ها', 'Section access')}
          description={tx(
            'بخش‌هایی که این نقش می‌تواند ببیند را علامت بزنید',
            'Check sections this role can access'
          )}
        >
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {topModules.map((mod) => {
              const on = moduleKeys.includes(mod.key);
              return (
                <button
                  key={mod.key}
                  type="button"
                  onClick={() => toggleModule(mod.key)}
                  className={cn(
                    'rounded-xl border px-3 py-2.5 text-start text-sm font-semibold transition',
                    on
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-muted)]'
                  )}
                >
                  {tn(mod.key)}
                </button>
              );
            })}
          </div>
        </SettingsSection>

        <div>
          <p className="mb-2 text-sm font-bold text-[var(--text-primary)]">
            {tx('صفحات خاص (اختیاری)', 'Special pages (optional)')}
          </p>
          <div className="flex flex-wrap gap-2">
            {EXTRA_PAGE_KEYS.map((key) => {
              const denied = deniedChildren.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleDenied(key)}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-xs font-semibold',
                    denied
                      ? 'border-rose-200 bg-rose-50 text-rose-700 line-through'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  )}
                >
                  {tn(key)}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={profitLoss}
            onChange={(e) => setProfitLoss(e.target.checked)}
            className="rounded border-[var(--border)]"
          />
          {tx('دسترسی مفاد و ضرر', 'Profit & loss access')}
        </label>

        <SettingsCard
          title={tx('قفل روی IP سیستم', 'Lock to system IP')}
          description={tx(
            'این نقش فقط از رایانه/شبکه‌ای با IP مجاز باز می‌شود — بدون نقش در صفحه ورود.',
            'This role only opens from allowed machine/network IPs — no role picker on login.'
          )}
          scope="SYSTEM"
        >
          <div className="space-y-4">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-3">
              <input
                type="checkbox"
                className="mt-1"
                checked={companyNetworkOnly}
                onChange={(e) => setCompanyNetworkOnly(e.target.checked)}
              />
              <span>
                <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                  <Shield className="h-4 w-4 text-[var(--accent)]" />
                  {tx('فعال‌سازی محدودیت IP', 'Enable IP restriction')}
                </span>
                <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                  {tx(
                    'اگر خاموش باشد، از هر IP می‌تواند وارد شود (با رمز خودش).',
                    'If off, any IP can sign in with this role’s credentials.'
                  )}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-3">
              <input
                type="checkbox"
                className="mt-1"
                checked={blockMobile}
                onChange={(e) => setBlockMobile(e.target.checked)}
              />
              <span>
                <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                  <Smartphone className="h-4 w-4 text-rose-600" />
                  {tx('مسدود کردن موبایل', 'Block mobile devices')}
                </span>
                <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                  {tx(
                    'ورود از گوشی و تبلت برای این نقش مجاز نیست.',
                    'Phones and tablets cannot use this role.'
                  )}
                </span>
              </span>
            </label>

            {companyNetworkOnly ? (
              <div className="rounded-xl border border-[var(--accent)]/20 bg-[var(--accent-soft)] p-3">
                <Label className="text-[var(--accent)]">
                  {tx('IP مجاز این نقش', 'Allowed IPs for this role')}
                </Label>
                <p className="mt-1 text-[11px] leading-5 text-[var(--accent)]">
                  {tx(
                    'IP دقیق یک سیستم (مثل 192.168.1.25) یا محدوده شبکه (مثل 192.168.1.0/24) را اضافه کنید.',
                    'Add an exact machine IP (e.g. 192.168.1.25) or a network range (e.g. 192.168.1.0/24).'
                  )}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {ipList.map((ip) => (
                    <span
                      key={ip}
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent)]/30 bg-[var(--surface-elevated)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--accent)]"
                      dir="ltr"
                    >
                      {ip.endsWith('/32') ? ip.replace(/\/32$/, '') : ip}
                      <button
                        type="button"
                        onClick={() => removeIp(ip)}
                        className="rounded p-0.5 text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600"
                        aria-label={tx('حذف', 'Remove')}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                  {ipList.length === 0 ? (
                    <span className="text-xs text-amber-700">
                      {tx('لیست خالی است', 'List is empty')}
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 flex gap-2">
                  <Input
                    value={ipDraft}
                    onChange={(e) => {
                      setIpDraft(e.target.value);
                      setIpError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addIp();
                      }
                    }}
                    dir="ltr"
                    placeholder="192.168.1.25"
                    className="font-mono text-xs"
                  />
                  <Button type="button" variant="outline" onClick={addIp} className="shrink-0">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {ipError ? (
                  <p className="mt-2 text-xs text-rose-600">{ipError}</p>
                ) : null}
              </div>
            ) : null}
          </div>
        </SettingsCard>

        <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button onClick={handleSave} disabled={!name.trim()}>
            {t('save')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
