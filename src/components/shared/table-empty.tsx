'use client';

import { TableCell, TableRow } from '@/components/ui/table';
import { useI18n } from '@/lib/i18n/store';

export function TableEmpty({ colSpan, message }: { colSpan: number; message?: string }) {
  const { t } = useI18n();
  return (
    <TableRow className="hover:bg-transparent even:bg-transparent">
      <TableCell
        colSpan={colSpan}
        className="bg-[var(--card-bg)] py-12 text-center text-sm text-[var(--text-muted)]"
      >
        <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] bg-[var(--surface-secondary)] text-lg text-[var(--accent)]">
            ∅
          </span>
          <p className="font-medium text-[var(--text-secondary)]">
            {message ?? t('noRowsYet')}
          </p>
        </div>
      </TableCell>
    </TableRow>
  );
}
