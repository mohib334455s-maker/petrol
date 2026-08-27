'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function JournalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Journal page error:', error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center">
      <h1 className="text-lg font-bold text-[var(--text-primary)]">روزنامچه باز نشد</h1>
      <p className="text-sm leading-6 text-[var(--text-muted)]">
        یک خطای موقت رخ داد. دوباره تلاش کنید یا صفحه را تازه‌سازی کنید.
      </p>
      <Button className="rounded-xl" onClick={reset}>
        تلاش دوباره
      </Button>
    </div>
  );
}
