'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  GLOBAL_SHORTCUTS,
  contextShortcuts,
  matchShortcut,
  shortcutHandler,
  type ShortcutContext,
  type ShortcutId,
} from '@/lib/keyboard/shortcuts';
import { ShortcutHelpOverlay } from './shortcut-help-overlay';

type KeyboardCtx = {
  register: (ctx: Partial<ShortcutContext>) => void;
  showHelp: () => void;
};

const Ctx = createContext<KeyboardCtx | null>(null);

export function KeyboardProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [helpOpen, setHelpOpen] = useState(false);
  const [overrides, setOverrides] = useState<Partial<ShortcutContext>>({});

  const register = useCallback((ctx: Partial<ShortcutContext>) => {
    setOverrides((prev) => ({ ...prev, ...ctx }));
  }, []);

  const baseCtx = useMemo<ShortcutContext>(
    () => ({
      pathname,
      onHelp: () => setHelpOpen(true),
      onGlobalSearch: () => {
        window.dispatchEvent(new CustomEvent('turkman:focus-search'));
      },
      onSettings: () => router.push('/dashboard/settings'),
      onRefresh: () => router.refresh(),
      onReceipt: () => {
        if (pathname.includes('/customers/')) {
          router.push(`${pathname}?action=receipt`);
          return;
        }
        if (pathname.includes('/wagons/')) {
          const id = pathname.split('/').pop();
          router.push(`/dashboard/wagons/unload?wagonId=${id}`);
          return;
        }
        router.push('/dashboard/journal?type=CUSTOMER_RECEIPT');
      },
      onPayment: () => {
        if (pathname.includes('/suppliers/')) {
          router.push(`${pathname}?action=payment`);
          return;
        }
        router.push('/dashboard/journal?type=SUPPLIER_PAYMENT');
      },
      onSearch: () => {
        window.dispatchEvent(new CustomEvent('turkman:focus-search'));
      },
      onNew: () => {
        window.dispatchEvent(new CustomEvent('turkman:action-new'));
      },
      onSave: () => {
        window.dispatchEvent(new CustomEvent('turkman:action-save'));
      },
      onPrint: () => {
        window.dispatchEvent(new CustomEvent('turkman:action-print'));
      },
      onMore: () => router.push('/dashboard/reports'),
      onFullscreen: () => {
        if (!document.fullscreenElement) void document.documentElement.requestFullscreen();
        else void document.exitFullscreen();
      },
      ...overrides,
    }),
    [pathname, router, overrides]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      const inField = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.shiftKey && e.key === '?') {
        e.preventDefault();
        setHelpOpen(true);
        return;
      }

      for (const def of GLOBAL_SHORTCUTS) {
        if (!matchShortcut(e, def.keys)) continue;
        if (inField && !['F1', 'F5', 'Escape'].includes(e.key) && !def.keys.some((k) => k.includes('ctrl'))) {
          continue;
        }
        const fn = shortcutHandler(def.id, baseCtx);
        if (fn) {
          e.preventDefault();
          fn();
        }
        break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [baseCtx]);

  const ctxLabels = contextShortcuts(pathname);

  return (
    <Ctx.Provider value={{ register, showHelp: () => setHelpOpen(true) }}>
      {children}
      <ShortcutHelpOverlay
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        pathname={pathname}
        contextLabels={ctxLabels}
      />
    </Ctx.Provider>
  );
}

export function useKeyboardShortcuts(ctx?: Partial<ShortcutContext>) {
  const api = useContext(Ctx);
  useEffect(() => {
    if (!api || !ctx) return;
    api.register(ctx);
  }, [api, ctx]);
  return api;
}

export function ShortcutHint({ shortcut }: { shortcut: ShortcutId }) {
  const def = GLOBAL_SHORTCUTS.find((s) => s.id === shortcut);
  if (!def?.fKey) return null;
  return (
    <kbd className="ms-1.5 rounded border border-[var(--border)] bg-[var(--surface-secondary)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
      {def.fKey}
    </kbd>
  );
}
