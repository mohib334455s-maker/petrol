'use client';

import { Badge } from '@/components/ui/badge';
import {
  statusLabel,
  statusTone,
  TONE_CLASSES,
  type StatusDomain,
} from '@/lib/status-system';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

export function StatusBadge({
  domain,
  value,
  className,
}: {
  domain: StatusDomain;
  value: string;
  className?: string;
}) {
  const { locale } = useI18n();
  const tone = statusTone(domain, value);
  return (
    <Badge
      variant="muted"
      className={cn('border-0 font-semibold', TONE_CLASSES[tone], className)}
    >
      {statusLabel(domain, value, locale === 'en' ? 'en' : 'fa')}
    </Badge>
  );
}
