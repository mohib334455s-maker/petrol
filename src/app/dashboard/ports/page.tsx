'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/shared/page-header';
import { CompactFormDialog } from '@/components/shared/compact-form-dialog';
import { TableEmpty } from '@/components/shared/table-empty';
import { MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useCompanyFormOptions } from '@/lib/use-company-form';
import { useOpsStore } from '@/lib/ops-store';
import { useI18n } from '@/lib/i18n/store';
import type { CompanyKey } from '@/lib/demo-data';

export default function PortsPage() {
  const { t, locale, tx } = useI18n();
  const { company } = useCompanyStore();
  const { options: companyOptions, defaultCompany, showCompanyField } =
    useCompanyFormOptions();
  const ports = useOpsStore((s) => s.ports);
  const addPort = useOpsStore((s) => s.addPort);
  const updatePort = useOpsStore((s) => s.updatePort);
  const removePort = useOpsStore((s) => s.removePort);
  const [createOpen, setCreateOpen] = useState(false);

  const rows = useMemo(
    () => ports.filter((p) => matchesCompany(p.company, company)),
    [ports, company]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={tx('بندرها', 'Ports')}
        description={
          locale === 'en'
            ? 'Create ports first — warehouses and filters only use ports you add here.'
            : 'اول بندر بسازید — ذخایر و فیلترها فقط از بندرهایی که اینجا ثبت می‌کنید استفاده می‌کنند.'
        }
        actions={
          <>
            <Link href="/dashboard/warehouses">
              <Button variant="outline">{t('pageWarehouses')}</Button>
            </Link>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="ms-2 h-4 w-4" />
              {tx('ایجاد بندر', 'Create port')}
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden rounded-xl border-[var(--border)]">
        <CardContent className="px-0 pb-4 pt-2 lg:pb-0">
          <ResponsiveData
            table={
              <div className="table-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tx('کد', 'Code')}</TableHead>
                      <TableHead>{tx('نام بندر', 'Port name')}</TableHead>
                      <TableHead>{tx('کشور', 'Country')}</TableHead>
                      <TableHead>{t('colStatus')}</TableHead>
                      <TableHead className="text-center">{t('colActions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableEmpty
                        colSpan={5}
                        message={tx(
                          'هنوز بندری ثبت نشده — ایجاد بندر را بزنید',
                          'No ports yet — click Create port'
                        )}
                      />
                    ) : null}
                    {rows.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="num font-semibold">{p.code}</TableCell>
                        <TableCell className="font-medium">
                          {locale === 'en' ? p.nameEn || p.name : p.name}
                        </TableCell>
                        <TableCell>{p.country || '—'}</TableCell>
                        <TableCell>
                          <Badge variant={p.status === 'active' ? 'success' : 'warning'}>
                            {p.status === 'active'
                              ? locale === 'en'
                                ? 'Active'
                                : 'فعال'
                              : locale === 'en'
                                ? 'Inactive'
                                : 'غیرفعال'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap justify-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                updatePort(p.id, {
                                  status: p.status === 'active' ? 'inactive' : 'active',
                                })
                              }
                            >
                              {p.status === 'active'
                                ? tx('غیرفعال', 'Disable')
                                : tx('فعال', 'Enable')}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-rose-600"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    tx('این بندر حذف شود؟', 'Delete this port?')
                                  )
                                ) {
                                  removePort(p.id);
                                }
                              }}
                            >
                              {t('delete')}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            }
            cards={
              rows.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  {tx(
                    'هنوز بندری ثبت نشده — ایجاد بندر را بزنید',
                    'No ports yet — click Create port'
                  )}
                </p>
              ) : (
                rows.map((p) => (
                  <MobileRecordCard
                    key={p.id}
                    title={locale === 'en' ? p.nameEn || p.name : p.name}
                    subtitle={p.code}
                    badge={
                      <Badge variant={p.status === 'active' ? 'success' : 'warning'}>
                        {p.status === 'active'
                          ? locale === 'en'
                            ? 'Active'
                            : 'فعال'
                          : locale === 'en'
                            ? 'Inactive'
                            : 'غیرفعال'}
                      </Badge>
                    }
                    metrics={[
                      { label: tx('کشور', 'Country'), value: p.country || '—' },
                    ]}
                  />
                ))
              )
            }
          />
        </CardContent>
      </Card>

      <CompactFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={tx('ایجاد بندر', 'Create port')}
        description={tx(
          'بندر را اینجا ثبت کنید؛ بعد در ذخیره و فیلترها انتخاب می‌شود.',
          'Register the port here; then pick it on warehouses and filters.'
        )}
        fields={[
          {
            key: 'code',
            label: tx('کد بندر', 'Port code'),
            required: true,
            dir: 'ltr',
            placeholder: 'TQG',
          },
          {
            key: 'name',
            label: tx('نام بندر', 'Port name'),
            required: true,
            placeholder: locale === 'en' ? 'e.g. Torghundi' : 'مثلاً تورغندی',
          },
          {
            key: 'nameEn',
            label: tx('نام انگلیسی', 'English name'),
            dir: 'ltr',
          },
          {
            key: 'country',
            label: tx('کشور', 'Country'),
            placeholder: locale === 'en' ? 'Afghanistan' : 'افغانستان',
          },
          ...(showCompanyField
            ? [
                {
                  key: 'company',
                  label: t('colCompany'),
                  type: 'select' as const,
                  options: companyOptions,
                },
              ]
            : []),
          { key: 'notes', label: t('colNotes') },
        ]}
        initial={{ company: defaultCompany }}
        submitLabel={t('save')}
        onSubmit={(v) => {
          const name = v.name.trim();
          if (!name) return;
          addPort({
            code: (v.code || name).trim().toUpperCase(),
            name,
            nameEn: (v.nameEn || name).trim(),
            country: (v.country || '').trim(),
            company: (v.company as CompanyKey) || defaultCompany,
            status: 'active',
            notes: v.notes || '',
          });
        }}
      />
    </div>
  );
}
