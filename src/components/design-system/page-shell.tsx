'use client';

import { cn } from '@/lib/utils';
import { Breadcrumb, type BreadcrumbItem } from './breadcrumb';

export function PageShell({
  children,
  className,
  maxWidth = '1400px',
  breadcrumbs,
}: {
  children: React.ReactNode;
  className?: string;
  maxWidth?: string | false;
  breadcrumbs?: BreadcrumbItem[];
}) {
  return (
    <div
      className={cn(
        'animate-fade-in space-y-4 pb-6 lg:space-y-5',
        maxWidth && 'mx-auto',
        className
      )}
      style={maxWidth ? { maxWidth } : undefined}
    >
      {breadcrumbs?.length ? <Breadcrumb items={breadcrumbs} /> : null}
      {children}
    </div>
  );
}
