'use client';

import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/shared/page-header';
import { DetailHero } from './detail-hero';
import { OpsTabs } from '@/components/ops/ops-ui';

export function DetailPageShell({
  headerTitle,
  headerDescription,
  headerActions,
  hero,
  tabs,
  activeTab,
  onTabChange,
  children,
  className,
}: {
  headerTitle?: string;
  headerDescription?: string;
  headerActions?: React.ReactNode;
  hero: React.ComponentProps<typeof DetailHero>;
  tabs: Array<{ id: string; label: string }>;
  activeTab: string;
  onTabChange: (id: string) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-4 animate-fade-in lg:space-y-5', className)}>
      {headerTitle ? (
        <PageHeader title={headerTitle} description={headerDescription} actions={headerActions} hideIcon />
      ) : null}
      <DetailHero {...hero} />
      <div className="sticky top-[3.25rem] z-20 -mx-1 bg-[var(--background)]/90 px-1 py-1 backdrop-blur-sm">
        <OpsTabs tabs={tabs} active={activeTab} onChange={onTabChange} />
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}
