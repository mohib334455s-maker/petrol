'use client';

import { useState } from 'react';
import { FileSpreadsheet, FileText, Loader2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { exportToExcel, exportToPdf, type ExportColumn, type ExportRow } from '@/lib/export';
import { useCompanyStore } from '@/lib/company-store';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

type ExportButtonsProps = {
  filename: string;
  title: string;
  columns: ExportColumn[];
  rows: ExportRow[];
  disabled?: boolean;
  size?: 'sm' | 'default';
  className?: string;
  company?: string;
  subtitle?: string;
  onPrint?: () => void;
  printLabel?: string;
  onPdf?: () => void | Promise<void>;
};

export function ExportButtons({
  filename,
  title,
  columns,
  rows,
  disabled,
  size = 'sm',
  className,
  company,
  subtitle,
  onPrint,
  printLabel,
  onPdf,
}: ExportButtonsProps) {
  const { tx } = useI18n();
  const storeCompany = useCompanyStore((s) => s.company);
  const resolvedCompany = company || storeCompany;
  const [busy, setBusy] = useState(false);

  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-1 shadow-[var(--card-shadow)]',
        className
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size={size}
        disabled={disabled}
        className="h-9 rounded-xl px-3 text-[var(--success)] hover:bg-[var(--success-soft)]"
        onClick={() => exportToExcel(filename, columns, rows)}
      >
        <FileSpreadsheet className="me-2 h-4 w-4" />
        Excel
      </Button>
      <span className="hidden h-5 w-px bg-[var(--border)] sm:block" />
      <Button
        type="button"
        variant="ghost"
        size={size}
        disabled={disabled || busy}
        className="h-9 rounded-xl px-3 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
        onClick={async () => {
          setBusy(true);
          try {
            if (onPdf) {
              await onPdf();
            } else {
              await exportToPdf(title, columns, rows, {
                company: resolvedCompany,
                subtitle,
              });
            }
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? (
          <Loader2 className="me-2 h-4 w-4 animate-spin" />
        ) : (
          <FileText className="me-2 h-4 w-4" />
        )}
        PDF
      </Button>
      {onPrint ? (
        <>
          <span className="hidden h-5 w-px bg-[var(--border)] sm:block" />
          <Button
            type="button"
            variant="ghost"
            size={size}
            disabled={disabled}
            className="h-9 rounded-xl px-3 text-[var(--info)] hover:bg-[var(--info-soft)]"
            onClick={onPrint}
          >
            <Printer className="me-2 h-4 w-4" />
            {printLabel || tx('چاپ', 'Print')}
          </Button>
        </>
      ) : null}
    </div>
  );
}
