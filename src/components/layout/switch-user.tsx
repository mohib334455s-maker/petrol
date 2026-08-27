'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuthStore } from '@/lib/auth-store';
import { useI18n } from '@/lib/i18n/store';

/** Switch user requires re-authentication — never silent impersonation. */
export function SwitchUserControl() {
  const { tx } = useI18n();
  const clear = useAuthStore((s) => s.clear);
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const startSwitch = () => {
    setOpen(true);
  };

  const confirmLogoutToLogin = async () => {
    clear();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    router.push('/login?switch=1');
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={startSwitch}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover-bg)]"
      >
        <UserRound className="h-4 w-4" />
        {tx('تغییر کاربر', 'Switch user')}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[var(--text-primary)]/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5">
            <p className="text-base font-bold text-[var(--text-primary)]">
              {tx('تغییر کاربر', 'Switch user')}
            </p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {tx(
                'برای ورود به حساب دیگر باید از حساب فعلی خارج شوید و با نام کاربری و رمز خود احراز هویت کنید. ورود بدون رمز مجاز نیست.',
                'To open another account you must sign out and authenticate with that user’s own credentials. Silent impersonation is not allowed.'
              )}
            </p>
            <div className="mt-4 space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
              <Label>{tx('مرحله بعد', 'Next step')}</Label>
              <Input disabled value={tx('صفحه ورود', 'Login screen')} />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {tx('انصراف', 'Cancel')}
              </Button>
              <Button type="button" onClick={confirmLogoutToLogin}>
                <LogOut className="me-1 h-4 w-4" />
                {tx('خروج و ورود مجدد', 'Sign out & login')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
