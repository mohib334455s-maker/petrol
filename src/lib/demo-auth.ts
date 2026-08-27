const FALSY = new Set(['false', '0', 'no', 'off']);
const TRUTHY = new Set(['true', '1', 'yes', 'on']);

function readFlag(...keys: string[]): string {
  if (typeof process === 'undefined') return '';
  for (const key of keys) {
    const v = process.env[key];
    if (v != null && String(v).trim() !== '') return String(v).trim().toLowerCase();
  }
  return '';
}

/**
 * Demo mode default ON so Vercel/local testing can run without perfect PG.
 * Set DEMO_AUTH=false and NEXT_PUBLIC_DEMO_AUTH=false for strict production DB-only.
 */
export function isDemoModeEnabled(): boolean {
  const flag = readFlag('NEXT_PUBLIC_DEMO_AUTH', 'DEMO_AUTH');
  if (FALSY.has(flag)) return false;
  if (TRUTHY.has(flag)) return true;
  return true;
}

/** @deprecated Prefer isDemoModeEnabled — kept for server auth routes. */
export function isDemoAuth(): boolean {
  return isDemoModeEnabled();
}
