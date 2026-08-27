'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Globe2,
  Loader2,
  Lock,
  UserRound,
} from 'lucide-react';
import { LocaleEffects } from '@/components/layout/locale-effects';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import { ARYA_LOGO_SRC, TURKMEN_LOGO_SRC } from '@/lib/brand';

const REMEMBER_KEY = 'turkman-login-user';
const HERO_SRC = '/login-hero.png';

export function LoginForm() {
  const { t, locale, dir, tx } = useI18n();
  const toggleLocale = useUiStore((s) => s.toggleLocale);
  const setSession = useAuthStore((s) => s.setSession);

  const [username, setUsername] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(REMEMBER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    if (typeof window === 'undefined') return '';
    const reason = new URLSearchParams(window.location.search).get('reason');
    if (reason === 'mobile_blocked') {
      return tx('این حساب اجازه ورود از موبایل را ندارد', 'This account cannot log in from mobile');
    }
    if (reason === 'network_blocked') {
      return tx('ورود فقط از IP مجاز این نقش امکان‌پذیر است', 'Login is only allowed from this role’s permitted IP');
    }
    return '';
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: username, username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || t('loginError'));
        setLoading(false);
        return;
      }

      try {
        if (remember) window.localStorage.setItem(REMEMBER_KEY, username.trim());
        else window.localStorage.removeItem(REMEMBER_KEY);
      } catch {
        /* ignore */
      }

      setSession({
        role: data.user?.role,
        email: data.user?.email,
        fullName: data.user?.fullName,
        companyAccess: data.user?.companyAccess,
      });
      window.location.assign('/dashboard');
    } catch {
      setError(t('serverError'));
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[var(--background)] text-[var(--text-primary)]" dir={dir}>
      <LocaleEffects />

      <button
        type="button"
        onClick={toggleLocale}
        className="absolute start-4 top-[max(1rem,env(safe-area-inset-top))] z-20 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)] sm:start-6"
      >
        <Globe2 className="h-3.5 w-3.5 text-[var(--accent)]" />
        {locale === 'fa' ? 'EN' : 'FA'}
      </button>

      <div className="relative z-10 mx-auto grid min-h-[100dvh] max-w-6xl items-center gap-6 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:gap-10 lg:px-10 lg:py-12">
        {/* Login card — no company switch */}
        <div className="order-1 mx-auto w-full max-w-[420px] lg:mx-0 lg:justify-self-end">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 sm:p-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="relative mb-3 h-14 w-[5.5rem]">
                <Image
                  src={ARYA_LOGO_SRC}
                  alt={tx('آزیا آریا', 'Azya Aria')}
                  fill
                  className="object-contain"
                  sizes="88px"
                  priority
                />
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                {tx('ورود به سیستم', 'Sign in')}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-muted)]">
                {tx('حساب سازمانی خود را وارد کنید', 'Enter your organization account')}
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {error ? (
                <div className="rounded-lg border border-[var(--danger)]/25 bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">
                  {error}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label htmlFor="username" className="block text-sm font-medium text-[var(--text-secondary)]">
                  {t('username')}
                </label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    id="username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    disabled={loading}
                    dir="ltr"
                    autoComplete="username"
                    className="h-12 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pe-3 ps-11 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--focus-ring)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-[var(--text-secondary)]">
                  {t('password')}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                    dir="ltr"
                    autoComplete="current-password"
                    className="h-12 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pe-11 ps-11 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--focus-ring)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)]"
                    aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 text-xs">
                <button type="button" className="font-medium text-[var(--accent)] hover:underline">
                  {tx('رمز را فراموش کرده‌اید؟', 'Forgot password?')}
                </button>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="rounded border-[var(--input-border)] accent-[var(--accent)]"
                  />
                  {tx('مرا به خاطر بسپار', 'Remember me')}
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-12 w-full items-center justify-center gap-2.5 rounded-lg bg-[var(--accent)] text-sm font-bold text-[var(--accent-foreground)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {loading ? t('loggingIn') : tx('ورود به سیستم', 'Sign in')}
                {!loading ? (
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--surface)]/15">
                    <ArrowRight className="h-3.5 w-3.5" style={{ transform: dir === 'rtl' ? 'rotate(180deg)' : undefined }} />
                  </span>
                ) : null}
              </button>

              <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-3 text-center">
                <p className="text-[11px] text-[var(--text-muted)]">
                  {tx('حساب دمو برای تست کامل', 'Demo account for full testing')}
                </p>
                <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]" dir="ltr">
                  turkman / aria1234
                </p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setUsername('turkman');
                    setPassword('aria1234');
                    window.setTimeout(() => {
                      const form = document.querySelector('form');
                      form?.requestSubmit();
                    }, 0);
                  }}
                  className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--accent)] transition hover:bg-[var(--accent-soft)]"
                >
                  {tx('ورود سریع دمو (ادمین هر دو شرکت)', 'Quick demo sign-in (admin, both companies)')}
                </button>
              </div>
            </form>
          </div>

          {/* Mobile-only compact brand strip */}
          <div className="mt-6 flex items-center justify-center gap-4 lg:hidden">
            <div className="relative h-10 w-20">
              <Image src={ARYA_LOGO_SRC} alt="" fill className="object-contain" sizes="80px" />
            </div>
            <span className="h-8 w-px bg-[var(--border)]" />
            <div className="relative h-10 w-20">
              <Image src={TURKMEN_LOGO_SRC} alt="" fill className="object-contain" sizes="80px" />
            </div>
          </div>
        </div>

        {/* Brand / hero panel */}
        <aside className="order-2 hidden min-h-[520px] flex-col justify-center lg:flex">
          <div className="mb-6 flex items-center justify-center gap-6 xl:gap-8">
            <div className="relative h-16 w-36 xl:h-[4.5rem] xl:w-40">
              <Image
                src={ARYA_LOGO_SRC}
                alt={tx('شرکت آزیا آریا', 'Azya Aria LTD')}
                fill
                className="object-contain"
                sizes="160px"
                priority
              />
            </div>
            <span className="h-12 w-px bg-[var(--border)]" />
            <div className="relative h-16 w-36 xl:h-[4.5rem] xl:w-40">
              <Image
                src={TURKMEN_LOGO_SRC}
                alt={tx('ترکمن پترولیوم', 'Turkmen Petroleum')}
                fill
                className="object-contain"
                sizes="160px"
                priority
              />
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-lg overflow-hidden">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src={HERO_SRC}
                alt=""
                fill
                className="object-contain object-center"
                sizes="(max-width: 1200px) 50vw, 520px"
                priority
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
