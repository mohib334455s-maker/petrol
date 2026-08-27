'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FileText, Plus, Wallet } from 'lucide-react';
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
import { ModuleSettingsButton } from '@/components/settings/module-settings-button';
import { ExportButtons } from '@/components/shared/export-buttons';
import { RecordActions } from '@/components/shared/record-actions';
import { ExtraRow, MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { TableEmpty } from '@/components/shared/table-empty';
import { CompactFormDialog } from '@/components/shared/compact-form-dialog';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useCompanyFormOptions } from '@/lib/use-company-form';
import { emptyContract, useOpsStore } from '@/lib/ops-store';
import { formatCurrency, formatNumber } from '@/lib/utils';
import type { CompanyKey } from '@/lib/demo-data';
import { useI18n } from '@/lib/i18n/store';
import { useProductCatalog } from '@/lib/product-catalog';
import {
  unitSelectOptions,
  currencySelectOptions,
  locationSelectOptions,
  portSelectOptions,
  countrySelectOptions,
  findProduct,
} from '@/lib/catalog-master';
import { FlowLinks, PURCHASE_FLOW_STEPS } from '@/components/shared/flow-links';
import { exportContractDocument, exportContractsListDocument } from '@/lib/export';
import { isContractOpenForExpenses } from '@/lib/permissions';
import { contractValue, paymentProgress } from '@/lib/contract-payments';
import { notifyAdminChange } from '@/lib/activity-store';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';

export default function ContractsPage() {
  const { t, tn, locale, tx } = useI18n();
  const catalog = useProductCatalog();
  const { company } = useCompanyStore();
  const { options: companyOptions, defaultCompany, showCompanyField } =
    useCompanyFormOptions();
  const suppliers = useOpsStore((s) => s.suppliers);
  const items = useOpsStore((s) => s.contracts);
  const addContract = useOpsStore((s) => s.addContract);
  const updateContract = useOpsStore((s) => s.updateContract);
  const removeContract = useOpsStore((s) => s.removeContract);
  const searchParams = useSearchParams();
  const [createOpen, setCreateOpen] = useState(() => searchParams.get('new') === '1');
  const rows = items.filter((c) => matchesCompany(c.company, company));
  const activeRows = rows.filter((c) => isContractOpenForExpenses(c.status));

  const nextContractNo = `CT-${(company || defaultCompany || 'arya').toUpperCase()}-2026-${String(items.length + 1).padStart(3, '0')}`;

  const supplierOptions = suppliers
    .filter((s) => true)
    .map((s) => ({ value: String(s.id), label: `${s.name} · ${s.country}` }));

  const contractFields = [
    {
      key: 'number',
      label: tx('شماره قرارداد', 'Contract no.'),
      required: true,
      dir: 'ltr' as const,
      placeholder: nextContractNo,
      helper: tx('پیشنهاد خودکار — قابل ویرایش', 'Suggested sequence — editable'),
    },
    {
      key: 'supplierId',
      label: tx('شرکت طرف قرارداد', 'Supplier'),
      type: 'select' as const,
      required: true,
      options: supplierOptions,
      searchable: true,
    },
    {
      key: 'productCode',
      label: tx('نوع جنس', 'Product'),
      type: 'select' as const,
      required: true,
      options: catalog.map((p) => ({ value: p.code, label: `${p.label} (${p.unit})` })),
    },
    {
      key: 'unit',
      label: tx('واحد', 'Unit'),
      type: 'select' as const,
      options: unitSelectOptions(locale, 'DIESEL'),
      helper: tx('از کالا پر می‌شود؛ فقط واحدهای مجاز', 'Auto from product; change only if allowed'),
    },
    {
      key: 'totalQty',
      label: tx('مقدار کل قرارداد', 'Contract qty'),
      type: 'number' as const,
      required: true,
      min: 0,
      step: '0.01',
      suffix: tx('تن', 'tons'),
      dir: 'ltr' as const,
    },
    {
      key: 'pricePerUnit',
      label: tx('قیمت واحد', 'Unit price'),
      type: 'number' as const,
      required: true,
      min: 0,
      step: '0.01',
      dir: 'ltr' as const,
    },
    {
      key: 'currency',
      label: tx('ارز', 'Currency'),
      type: 'select' as const,
      options: currencySelectOptions(locale),
    },
    {
      key: 'origin',
      label: tx('مبدأ', 'Origin'),
      type: 'select' as const,
      options: countrySelectOptions(locale),
    },
    {
      key: 'border',
      label: tx('بندر / مرز', 'Border / Port'),
      type: 'select' as const,
      options: portSelectOptions(locale),
    },
    {
      key: 'location',
      label: tx('محل تخلیه', 'Unload location'),
      type: 'select' as const,
      options: locationSelectOptions(locale),
    },
    {
      key: 'company',
      label: t('colCompany'),
      type: 'select' as const,
      options: companyOptions,
    },
    { key: 'notes', label: t('colNotes'), fullWidth: true },
    {
      key: 'totalValueHint',
      label: tx('ارزش قرارداد (خودکار)', 'Contract value (auto)'),
      type: 'readonly' as const,
      helper: tx('مقدار × قیمت واحد', 'Qty × unit price'),
    },
  ].filter((f) => f.key !== 'company' || showCompanyField);

  return (
    <PageShell>
      <FlowLinks
        steps={PURCHASE_FLOW_STEPS.map((s) => ({
          ...s,
          active: s.href === '/dashboard/contracts',
        }))}
      />

      <PageHeader
        title={t('pageContracts')}
        description={tn('contractsDesc')}
        actions={
          <>
            <ModuleSettingsButton module="contracts" />
            <ExportButtons
              filename="contracts"
              title={t('pageContracts')}
              company={company}
              columns={[
                { key: 'number', label: tx('شماره قرارداد', 'Contract') },
                { key: 'supplierName', label: tx('شرکت طرف', 'Counterparty') },
                { key: 'product', label: tx('نوع جنس', 'Product') },
                { key: 'totalQty', label: tx('مقدار کل', 'Total qty') },
                { key: 'paidPct', label: tx('پرداخت٪', 'Paid %') },
                { key: 'paidAmount', label: tx('پرداخت‌شده', 'Paid') },
              ]}
              rows={rows.map((c) => {
                const progress = paymentProgress(
                  contractValue(c.totalQty, c.pricePerUnit),
                  c.paidAmount || 0
                );
                return {
                  ...c,
                  paidPct: `${progress.percent}%`,
                  paidAmount: progress.paidAmount,
                };
              })}
              onPdf={() =>
                exportContractsListDocument(
                  rows.map((c) => {
                    const progress = paymentProgress(
                      contractValue(c.totalQty, c.pricePerUnit),
                      c.paidAmount || 0
                    );
                    return {
                      number: c.number,
                      supplierName: c.supplierName,
                      product: c.product,
                      totalQty: c.totalQty,
                      arrived: c.arrived,
                      unloaded: c.unloaded,
                      sold: c.sold,
                      sellable: c.sellable,
                      transit: c.transit,
                      location: c.location,
                      status: c.status,
                      paidAmount: progress.paidAmount,
                      paidPercent: progress.percent,
                      contractValue: progress.contractVal,
                    };
                  }),
                  { company, title: t('pageContracts') }
                )
              }
            />
            <Link href="/dashboard/parties">
              <Button variant="outline">{t('pageParties')}</Button>
            </Link>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="ms-2 h-4 w-4" />
              {tx('قرارداد جدید', 'New contract')}
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card className="overflow-hidden rounded-2xl border-[var(--border)] shadow-none">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">{tx('ارزش قراردادهای فعال', 'Active contract value')}</p>
            <p className="mt-1 text-xl font-bold num">
              {formatCurrency(
                activeRows.reduce(
                  (s, c) => s + contractValue(c.totalQty, c.pricePerUnit),
                  0
                )
              )}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-[var(--border)] shadow-none">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">{tx('مقدار در راه', 'Qty in transit')}</p>
            <p className="mt-1 text-xl font-bold num">
              {formatNumber(
                rows.reduce((s, c) => s + Math.max(0, (c.totalQty || 0) - (c.arrived || 0)), 0),
                0
              )}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-[var(--border)] shadow-none">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">{tx('مقدار رسیده', 'Arrived qty')}</p>
            <p className="mt-1 text-xl font-bold num">
              {formatNumber(rows.reduce((s, c) => s + (c.arrived || 0), 0), 0)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-[var(--border)] shadow-none">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">{tx('باقی‌مانده', 'Remaining')}</p>
            <p className="mt-1 text-xl font-bold num">
              {formatNumber(
                rows.reduce(
                  (s, c) => s + Math.max(0, (c.totalQty || 0) - (c.unloaded || 0)),
                  0
                ),
                0
              )}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-[var(--border)] shadow-none">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">{tx('بدهی تأمین‌کننده', 'Supplier debt')}</p>
            <p className="mt-1 text-xl font-bold num text-rose-600">
              {formatCurrency(
                rows.reduce((s, c) => {
                  const val = contractValue(c.totalQty, c.pricePerUnit);
                  return s + Math.max(0, val - (c.paidAmount || 0));
                }, 0)
              )}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-[var(--border)] shadow-none">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">{tx('نزدیک تکمیل', 'Near complete')}</p>
            <p className="mt-1 text-xl font-bold num text-amber-700">
              {
                rows.filter((c) => {
                  const t = c.totalQty || 0;
                  return t > 0 && (c.arrived || 0) / t >= 0.85 && (c.arrived || 0) < t;
                }).length
              }
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-2xl border border-[var(--accent)]/30 bg-[var(--info-soft)] px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)]">
        <p className="font-bold text-[var(--accent)]">
          {tx('ثبت پرداخت قرارداد از کجا؟', 'Where to record contract payment?')}
        </p>
        <p className="mt-1 text-[var(--text-secondary)]">
          {tx(
            'روی شماره قرارداد کلیک کنید → در صفحه جزئیات بخش «پرداخت قرارداد» → دکمه «ثبت پرداخت». یا از ستون عملیات دکمه پرداخت را بزنید.',
            'Click contract number → on detail page open «Contract payments» → «Record payment». Or use the payment button in the actions column.'
          )}
        </p>
      </div>

      <SectionCard padding="none" className="overflow-hidden">
        <div className="p-4">
          <TableToolbar title={tx('جدول قراردادها', 'Contract list')} count={rows.length} />
        </div>
          <ResponsiveData
            table={
              <div className="table-scroll">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('شماره قرارداد', 'Contract no.')}</TableHead>
                <TableHead>{tx('شرکت طرف قرارداد', 'Counterparty')}</TableHead>
                <TableHead>{tx('نوع جنس', 'Product')}</TableHead>
                <TableHead>{tx('مقدار کل قرارداد', 'Contract qty')}</TableHead>
                <TableHead>{tx('آمد واگن/موتر', 'Arrived wagons/vehicles')}</TableHead>
                <TableHead>{tx('تخلیه', 'Unloaded')}</TableHead>
                <TableHead>{tx('فروش', 'Sold')}</TableHead>
                <TableHead>{tx('کسری', 'Shortage')}</TableHead>
                <TableHead>{tx('ضایعات', 'Waste')}</TableHead>
                <TableHead>{tx('قابل فروش', 'Sellable')}</TableHead>
                <TableHead>{tx('ترانزیت', 'Transit')}</TableHead>
                <TableHead>{tx('پرداخت‌شده', 'Paid')}</TableHead>
                <TableHead>{tx('پرداخت٪', 'Paid %')}</TableHead>
                <TableHead>{tx('محل', 'Location')}</TableHead>
                <TableHead>{tx('وضعیت', 'Status')}</TableHead>
                <TableHead>{tx('شرکت', 'Company')}</TableHead>
                <TableHead className="text-end">{tx('عملیات', 'Actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableEmpty colSpan={17} message={tx('هنوز قراردادی ثبت نشده است', 'No contracts yet')} />
              ) : null}
              {rows.map((c) => {
                const progress = paymentProgress(
                  contractValue(c.totalQty, c.pricePerUnit),
                  c.paidAmount || 0
                );
                return (
                <TableRow key={c.id}>
                  <TableCell className="font-semibold num">
                    <Link
                      href={`/dashboard/contracts/${c.id}`}
                      className="text-[var(--brand)] hover:underline"
                    >
                      {c.number}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/dashboard/suppliers/${c.supplierId}`}
                      className="hover:underline text-[var(--brand)]"
                    >
                      {c.supplierName}
                    </Link>
                  </TableCell>
                  <TableCell>{c.product}</TableCell>
                  <TableCell className="num">{formatNumber(c.totalQty, 0)}</TableCell>
                  <TableCell className="num">
                    {c.wagons ? `${c.wagons} / ` : ''}
                    {formatNumber(c.arrived, 0)}
                  </TableCell>
                  <TableCell className="num">{formatNumber(c.unloaded, 0)}</TableCell>
                  <TableCell className="num">{formatNumber(c.sold, 0)}</TableCell>
                  <TableCell className="num text-amber-700">
                    {formatNumber(c.shortage, 0)}
                  </TableCell>
                  <TableCell className="num text-red-600">
                    {formatNumber(c.waste, 0)}
                  </TableCell>
                  <TableCell className="num font-semibold text-emerald-700">
                    {formatNumber(c.sellable, 0)}
                  </TableCell>
                  <TableCell className="num">{formatNumber(c.transit, 0)}</TableCell>
                  <TableCell className="num text-emerald-700">
                    {formatCurrency(progress.paidAmount)}
                  </TableCell>
                  <TableCell className="num font-bold">{progress.percent}%</TableCell>
                  <TableCell>{c.location}</TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant={isContractOpenForExpenses(c.status) ? 'outline' : 'secondary'}
                      onClick={() =>
                        updateContract(c.id, {
                          status: isContractOpenForExpenses(c.status) ? 'inactive' : 'active',
                        })
                      }
                    >
                      {isContractOpenForExpenses(c.status) ? tx('فعال', 'Active') : tx('غیرفعال', 'Inactive')}
                    </Button>
                  </TableCell>
                  <TableCell>
                    <Badge variant="info">
                      {c.company === 'arya' ? tx('آریا', 'Aria') : tx('ترکمن', 'Turkmen')}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Link href={`/dashboard/contracts/${c.id}?pay=1`}>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          title={tx('ثبت پرداخت', 'Record payment')}
                          className="border-teal-200 text-teal-800"
                        >
                          <Wallet className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        title={tx('خروجی قرارداد', 'Export contract')}
                        className="border-emerald-200 text-emerald-800"
                        onClick={() =>
                          void exportContractDocument({
                            id: c.id,
                            number: c.number,
                            supplierName: c.supplierName,
                            product: c.product,
                            location: c.location,
                            company: c.company,
                            status: c.status,
                            totalQty: c.totalQty,
                            pricePerUnit: c.pricePerUnit,
                            arrived: c.arrived,
                            unloaded: c.unloaded,
                            sold: c.sold,
                            shortage: c.shortage,
                            waste: c.waste,
                            sellable: c.sellable,
                            transit: c.transit,
                            paidAmount: progress.paidAmount,
                            contractValue: progress.contractVal,
                            parties: [],
                          })
                        }
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </Button>
                      <RecordActions
                      title={tx('قرارداد', 'Contract')}
                      detailHref={`/dashboard/contracts/${c.id}`}
                      row={{
                        number: c.number,
                        supplierName: c.supplierName,
                        product: c.product,
                        totalQty: c.totalQty,
                        location: c.location,
                        sellable: c.sellable,
                      }}
                      fields={[
                        { key: 'number', label: tx('شماره', 'Number') },
                        { key: 'supplierName', label: tx('تأمین‌کننده', 'Supplier') },
                        { key: 'product', label: tx('کالا', 'Product') },
                        { key: 'totalQty', label: tx('مقدار کل', 'Total qty') },
                        { key: 'location', label: tx('محل', 'Location') },
                        { key: 'sellable', label: tx('قابل فروش', 'Sellable') },
                      ]}
                      onSave={(next) => {
                        updateContract(c.id, {
                          number: String(next.number ?? c.number),
                          supplierName: String(next.supplierName ?? c.supplierName),
                          product: String(next.product ?? c.product),
                          totalQty: Number(next.totalQty ?? c.totalQty),
                          location: String(next.location ?? c.location),
                          sellable: Number(next.sellable ?? c.sellable),
                        });
                      }}
                      onDelete={() => {
                        removeContract(c.id);
                        notifyAdminChange({
                          action: 'delete',
                          module: 'contracts',
                          moduleFa: 'قراردادها',
                          moduleEn: 'Contracts',
                          entityLabelFa: 'قرارداد',
                          entityLabelEn: 'contract',
                          entityName: c.number,
                        });
                      }}
                    />
                    </div>
                  </TableCell>
                </TableRow>
              );
              })}
            </TableBody>
          </Table>
              </div>
            }
            cards={
              rows.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">{tx('هنوز قراردادی ثبت نشده است', 'No contracts yet')}</p>
              ) : (
                rows.map((c) => {
                  const progress = paymentProgress(
                    contractValue(c.totalQty, c.pricePerUnit),
                    c.paidAmount || 0
                  );
                  return (
                  <MobileRecordCard
                    key={c.id}
                    title={c.supplierName}
                    subtitle={tx(`قرارداد ${c.number} · ${c.product}`, `Contract ${c.number} · ${c.product}`)}
                    badge={
                      <Badge variant={isContractOpenForExpenses(c.status) ? 'info' : 'warning'}>
                        {isContractOpenForExpenses(c.status) ? tx('فعال', 'Active') : tx('غیرفعال', 'Inactive')} ·{' '}
                        {c.company === 'arya' ? tx('آریا', 'Aria') : tx('ترکمن', 'Turkmen')}
                      </Badge>
                    }
                    metrics={[
                      { label: tx('مقدار کل', 'Total qty'), value: formatNumber(c.totalQty, 0) },
                      { label: tx('پرداخت‌شده', 'Paid'), value: formatCurrency(progress.paidAmount) },
                      { label: tx('پرداخت٪', 'Paid %'), value: `${progress.percent}%` },
                      { label: tx('قابل فروش', 'Sellable'), value: formatNumber(c.sellable, 0) },
                    ]}
                    extra={
                      <>
                        <ExtraRow label={tx('آمد', 'Arrived')} value={formatNumber(c.arrived, 0)} />
                        <ExtraRow label={tx('تخلیه', 'Unloaded')} value={formatNumber(c.unloaded, 0)} />
                        <ExtraRow label={tx('فروش', 'Sold')} value={formatNumber(c.sold, 0)} />
                        <ExtraRow label={tx('کسری', 'Shortage')} value={formatNumber(c.shortage, 0)} />
                        <ExtraRow label={tx('ضایعات', 'Waste')} value={formatNumber(c.waste, 0)} />
                      </>
                    }
                    footer={
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/dashboard/contracts/${c.id}?pay=1`}>
                          <Button size="sm" variant="outline" className="border-teal-200 text-teal-800">
                            <Wallet className="me-2 h-4 w-4" />
                            {tx('ثبت پرداخت', 'Payment')}
                          </Button>
                        </Link>
                        <RecordActions
                        layout="buttons"
                        title={tx('قرارداد', 'Contract')}
                        detailHref={`/dashboard/contracts/${c.id}`}
                        row={{
                          number: c.number,
                          supplierName: c.supplierName,
                          product: c.product,
                          totalQty: c.totalQty,
                          location: c.location,
                          sellable: c.sellable,
                        }}
                        fields={[
                          { key: 'number', label: tx('شماره', 'Number') },
                          { key: 'supplierName', label: tx('تأمین‌کننده', 'Supplier') },
                          { key: 'product', label: tx('کالا', 'Product') },
                          { key: 'totalQty', label: tx('مقدار کل', 'Total qty') },
                          { key: 'location', label: tx('محل', 'Location') },
                          { key: 'sellable', label: tx('قابل فروش', 'Sellable') },
                        ]}
                        onSave={(next) => {
                          updateContract(c.id, {
                            number: String(next.number ?? c.number),
                            supplierName: String(next.supplierName ?? c.supplierName),
                            product: String(next.product ?? c.product),
                            totalQty: Number(next.totalQty ?? c.totalQty),
                            location: String(next.location ?? c.location),
                            sellable: Number(next.sellable ?? c.sellable),
                          });
                        }}
                        onDelete={() => removeContract(c.id)}
                      />
                      </div>
                    }
                  />
                  );
                })
              )
            }
          />
      </SectionCard>

      <CompactFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={tx('قرارداد جدید', 'New contract')}
        description={tx(
          'فقط فیلدهای Master Data. آمد/تخلیه/فروش از عملیات واقعی محاسبه می‌شود — اینجا تایپ نمی‌شود.',
          'Master-data fields only. Arrivals/unload/sales come from operations — not typed here.',
        )}
        size="xl"
        fields={contractFields}
        initial={{
          number: nextContractNo,
          productCode: 'DIESEL',
          unit: 'تن',
          currency: 'USD',
          origin: 'ترکمنستان',
          border: 'بندر حیرتان',
          location: 'حیرتان',
          company: defaultCompany,
          totalQty: '',
          pricePerUnit: '',
          totalValueHint: '—',
        }}
        submitLabel={tx('ثبت قرارداد', 'Save contract')}
        onFieldChange={(key, value, all) => {
          const patch: Record<string, string> = {};
          if (key === 'productCode') {
            const p = findProduct(value);
            if (p) {
              patch.unit = p.unit;
            }
          }
          const qty = Number(key === 'totalQty' ? value : all.totalQty) || 0;
          const price = Number(key === 'pricePerUnit' ? value : all.pricePerUnit) || 0;
          if (qty > 0 && price > 0) {
            patch.totalValueHint = formatCurrency(qty * price);
          }
          return patch;
        }}
        onSubmit={(v) => {
          const product = catalog.find((p) => p.code === v.productCode);
          const supplier = suppliers.find((s) => s.id === Number(v.supplierId));
          if (!supplier) return;
          addContract({
            ...emptyContract((v.company as CompanyKey) || defaultCompany),
            number: (v.number || nextContractNo).trim(),
            supplierName: supplier.name,
            supplierId: supplier.id,
            product: product?.label || product?.name || v.productCode,
            productCode: v.productCode,
            unit: v.unit || product?.unit || 'تن',
            totalQty: Number(v.totalQty || 0),
            wagons: 0,
            arrived: 0,
            unloaded: 0,
            sold: 0,
            shortage: 0,
            waste: 0,
            sellable: 0,
            transit: 0,
            pricePerUnit: Number(v.pricePerUnit || 0),
            location: v.location || '',
            company: (v.company as CompanyKey) || defaultCompany,
            notes: [v.notes, v.origin ? `مبدأ: ${v.origin}` : '', v.border ? `بندر: ${v.border}` : '', v.currency ? `ارز: ${v.currency}` : '']
              .filter(Boolean)
              .join(' · '),
            status: 'draft',
          });
        }}
      />
    </PageShell>
  );
}
