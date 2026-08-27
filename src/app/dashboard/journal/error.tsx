'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';

export default function JournalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const autoCleared = useRef(false);

  useEffect(() => {
    console.error('Journal page error:', error);
    // One-shot: clear corrupt local ops cache then hard-reload journal.
    if (autoCleared.current) return;
    autoCleared.current = true;
    try {
      const flag = sessionStorage.getItem('journal-cache-cleared');
      if (flag === '1') return;
      sessionStorage.setItem('journal-cache-cleared', '1');
      window.localStorage.removeItem('erp-ops-v3');
      window.localStorage.removeItem('erp-ops-v2');
      window.location.replace('/dashboard/journal');
    } catch {
      /* ignore */
    }
  }, [error]);

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center">
      <h1 className="text-lg font-bold text-[var(--text-primary)]">روزنامچه باز نشد</h1>
      <p className="text-sm leading-6 text-[var(--text-muted)]">
        {error?.message
          ? error.message
          : 'یک خطای موقت رخ داد. دوباره تلاش کنید یا صفحه را تازه‌سازی کنید.'}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button className="rounded-xl" onClick={reset}>
          تلاش دوباره
        </Button>
        <Button
          variant="outline"
          className="rounded-xl"
          onClick={() => {
            try {
              window.localStorage.removeItem('erp-ops-v3');
              window.localStorage.removeItem('erp-ops-v2');
              sessionStorage.removeItem('journal-cache-cleared');
            } catch {
              /* ignore */
            }
            window.location.href = '/dashboard/journal';
          }}
        >
          پاک‌سازی کش و بازکردن
        </Button>
      </div>
    </div>
  );
}
