'use client';

import type { LucideIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { ModuleIcon } from '@/components/shared/module-icon';
import { Breadcrumb, type BreadcrumbItem } from '@/components/design-system/breadcrumb';
import { getRouteModuleMeta } from '@/lib/route-module-meta';
import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  description,
  actions,
  className,
  icon,
  moduleKey,
  hideIcon,
  breadcrumbs,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
  icon?: LucideIcon;
  moduleKey?: string;
  hideIcon?: boolean;
  breadcrumbs?: BreadcrumbItem[];
}) {
  const pathname = usePathname();
  const meta = getRouteModuleMeta(pathname);
  const ResolvedIcon = icon ?? meta?.icon;
  const resolvedModuleKey = moduleKey ?? meta?.navKey;

  return (
    <header className={cn('space-y-2', className)}>
      {breadcrumbs?.length ? <Breadcrumb items={breadcrumbs} /> : null}
      <div
        className={cn(
          'flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-start sm:justify-between'
        )}
      >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3">
          {!hideIcon && ResolvedIcon ? (
            <ModuleIcon
              icon={ResolvedIcon}
              moduleKey={resolvedModuleKey}
              size="md"
              className="shrink-0"
            />
          ) : null}
          <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl">
            {title}
          </h1>
        </div>
        {description ? (
          <p
            className={cn(
              'mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]',
              !hideIcon && ResolvedIcon ? 'sm:ps-[3.25rem]' : ''
            )}
          >
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:max-w-[min(100%,42rem)] sm:justify-end">
          {actions}
        </div>
      ) : null}
      </div>
    </header>
  );
}
