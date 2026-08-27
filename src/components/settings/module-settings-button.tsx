'use client';

import Link from 'next/link';
import { Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/store';

const MODULE_SETTINGS_HREF: Record<string, string> = {
  customers: '/dashboard/settings/modules/customers',
  contracts: '/dashboard/settings/modules/contracts',
  parties: '/dashboard/settings/modules/parties',
  wagons: '/dashboard/settings/modules/wagons',
  suppliers: '/dashboard/settings/modules/suppliers',
  inventory: '/dashboard/settings/modules/inventory',
  purchases: '/dashboard/settings/modules/suppliers',
  sales: '/dashboard/settings/modules/customers',
};

export function ModuleSettingsButton({ module }: { module: string }) {
  const { tx } = useI18n();
  const href = MODULE_SETTINGS_HREF[module] ?? '/dashboard/settings';
  return (
    <Button asChild size="sm" variant="outline">
      <Link href={href} title={tx('تنظیمات این بخش', 'Module settings')}>
        <Settings2 className="me-1 h-3.5 w-3.5" />
        {tx('تنظیمات این بخش', 'Settings')}
      </Link>
    </Button>
  );
}
