import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'ورود | ترکمن ERP',
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="bg-[var(--background)] p-8 text-center text-sm text-[var(--text-muted)]">…</div>}>
      <LoginForm />
    </Suspense>
  );
}
