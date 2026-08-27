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
          'flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4',
          'sm:flex-row sm:items-start sm:justify-between sm:gap-6'
        )}
      >
        <div className="min-w-0 flex-1 basis-full sm:basis-0">
          <div className="flex items-start gap-3">
            {!hideIcon && ResolvedIcon ? (
              <ModuleIcon
                icon={ResolvedIcon}
                moduleKey={resolvedModuleKey}
                size="md"
                className="mt-0.5 shrink-0"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl">
                {title}
              </h1>
              {description ? (
                <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
                  {description}
                </p>
              ) : null}
            </div>
          </div>
        </div>
        {actions ? (
          <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:max-w-[min(100%,36rem)] sm:justify-end">
            {actions}
          </div>
        ) : null}
      </div>
    </header>
  );
}
