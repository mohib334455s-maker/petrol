'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { ModuleIcon } from '@/components/shared/module-icon';
import { useI18n } from '@/lib/i18n/store';
import { modulePrimaryHref, type NavModule } from '@/lib/navigation';
import { cn } from '@/lib/utils';

export function OpsModuleCard({ mod }: { mod: NavModule }) {
  const { tn } = useI18n();
  const [open, setOpen] = useState(false);
  const children = mod.children ?? [];
  const hasChildren = children.length > 0;
  const href = modulePrimaryHref(mod);

  return (
    <article className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] outline-none">
      {hasChildren ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex w-full flex-1 flex-col p-5 text-start outline-none focus:outline-none focus-visible:outline-none"
          aria-expanded={open}
        >
          <div className="flex items-start justify-between gap-3">
            <ModuleIcon icon={mod.icon} moduleKey={mod.key} size="md" />
            <ChevronDown
              className={cn(
                'mt-1 h-4 w-4 shrink-0 text-[var(--text-muted)] transition',
                open && 'rotate-180 text-[var(--accent)]'
              )}
            />
          </div>
          <p className="mt-3.5 text-[15px] font-extrabold text-[var(--text-primary)]">{tn(mod.key)}</p>
          <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">{tn(mod.descKey)}</p>
        </button>
      ) : (
        <Link href={href} className="flex flex-1 flex-col p-5 outline-none focus:outline-none">
          <ModuleIcon icon={mod.icon} moduleKey={mod.key} size="md" />
          <p className="mt-3.5 text-[15px] font-extrabold text-[var(--text-primary)]">{tn(mod.key)}</p>
          <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">{tn(mod.descKey)}</p>
        </Link>
      )}

      {hasChildren && open ? (
        <ul className="mx-5 mb-5 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)]">
          {children.map((child) => (
            <li key={child.href}>
              <Link
                href={child.href}
                className="flex items-center justify-between gap-2 px-3 py-2.5 text-[13px] font-medium text-[var(--text-secondary)] outline-none hover:bg-[var(--surface-secondary)] focus:outline-none"
              >
                <span>{tn(child.key)}</span>
                <ChevronLeft className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
