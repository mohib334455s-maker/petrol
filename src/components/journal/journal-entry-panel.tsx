'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SearchableSelect } from '@/components/shared/searchable-select';
import { PreferredDateInput } from '@/components/shared/preferred-date-input';
import { SupplierPaymentAllocPanel } from '@/components/journal/supplier-payment-alloc-panel';
import { CustomerReceiptAllocPanel } from '@/components/journal/customer-receipt-alloc-panel';
import { TransactionContextCard, moneyStat, qtyStat } from '@/components/journal/transaction-context-card';
import {
  ContextBanner,
  Field,
  FormActions,
  FormBelow,
  FormShell,
  FormStack,
  FormTrain,
  FormSection,
  FormInset,
  FormDivider,
  LiveSummary,
  MoreDetails,
  formFieldGrow,
  jfField,
} from '@/components/journal/form-kit';
import { journalActionDef } from '@/lib/journal/actions';
import {
  customerReceiptAdvance,
  daysSince,
  lastCustomerReceipt,
  openReceivablesForCustomer,
} from '@/lib/journal/customer-receipt';
import {
  submitJournalAction,
  type JournalFormValues,
  type SubmitResult,
} from '@/lib/journal/submit';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useOpsStore } from '@/lib/ops-store';
import { useCurrencyStore } from '@/lib/currency-store';
import { useI18n } from '@/lib/i18n/store';
import {
  MASTER_PRODUCTS,
  MEASUREMENT_UNITS,
  paymentSourceOptions,
} from '@/lib/catalog-master';
import { lotAvailable, saleRemaining } from '@/lib/sales-flow';
import { computeContractFinance } from '@/lib/purchase-architecture';
import { formatCurrency, formatNumber, cn } from '@/lib/utils';
import type { BusinessTransaction, TransactionType, TransactionAllocationLine } from '@/lib/transactions/types';
import { OPS_EXPENSE_TYPES } from '@/lib/expense-ledger';
import {
  PG_FINANCIAL_TYPES,
  journalValuesToPgPayload,
  postTransactionViaApi,
  voidTransactionViaApi,
} from '@/lib/api/transactions-client';
import { fetchCustomers, fetchSuppliers } from '@/lib/api/master-data-client';
import {
  canFallbackToLocalStore,
  isApiUnavailableError,
  LOCAL_ONLY_JOURNAL_TYPES,
  SERVER_REQUIRED_MSG,
  SERVER_UNAVAILABLE_MSG,
} from '@/lib/runtime-flags';

const EXPENSE_CATS = OPS_EXPENSE_TYPES;

type Props = {
  type: TransactionType;
  dayIso: string;
  onDayChange: (iso: string) => void;
  saveAndNew: boolean;
  initialContractId?: string;
  initialPartyId?: string;
  editingTxn?: BusinessTransaction | null;
  onCancelEdit?: () => void;
  onSaved: (result: SubmitResult) => void;
};

function initialJournalValues(type: TransactionType): JournalFormValues {
  return {
    type,
    currency: 'USD',
    paymentMethod: 'cash',
    unit: 'تن',
    gjLines: [
      { account: '', debit: '', credit: '', currency: 'USD' },
      { account: '', debit: '', credit: '', currency: 'USD' },
    ],
    keepOnAccount: false,
  };
}

export function JournalEntryPanel({
  type,
  dayIso,
  onDayChange,
  saveAndNew,
  initialContractId,
  initialPartyId,
  editingTxn,
  onCancelEdit,
  onSaved,
}: Props) {
  const { tx, locale } = useI18n();
  const { company } = useCompanyStore();
  const action = journalActionDef(type);

  const customers = useOpsStore((s) => (Array.isArray(s.customers) ? s.customers : [])) ?? [];
  const suppliers = useOpsStore((s) => (Array.isArray(s.suppliers) ? s.suppliers : [])) ?? [];
  const contracts = useOpsStore((s) => (Array.isArray(s.contracts) ? s.contracts : [])) ?? [];
  const purchaseInvoices = useOpsStore((s) =>
    Array.isArray(s.purchaseInvoices) ? s.purchaseInvoices : []
  ) ?? [];
  const contractPayments = useOpsStore((s) =>
    Array.isArray(s.contractPayments) ? s.contractPayments : []
  ) ?? [];
  const businessTransactions = useOpsStore((s) =>
    Array.isArray(s.businessTransactions) ? s.businessTransactions : []
  ) ?? [];
  const warehouses = useOpsStore((s) =>
    Array.isArray(s.warehouseEntities) ? s.warehouseEntities : []
  ) ?? [];
  const partiesList = useOpsStore((s) =>
    Array.isArray(s.lists?.parties) ? (s.lists.parties as Array<Record<string, unknown>>) : []
  );
  const stockLots = useOpsStore((s) => (Array.isArray(s.stockLots) ? s.stockLots : [])) ?? [];
  const saleOrders = useOpsStore((s) => (Array.isArray(s.saleOrders) ? s.saleOrders : [])) ?? [];
  const customerGoodsLots = useOpsStore((s) =>
    Array.isArray(s.customerGoodsLots) ? s.customerGoodsLots : []
  ) ?? [];
  const createBusinessTransaction = useOpsStore((s) => s.createBusinessTransaction);
  const cacheCustomersFromApi = useOpsStore((s) => s.cacheCustomersFromApi);
  const cacheSuppliersFromApi = useOpsStore((s) => s.cacheSuppliersFromApi);
  const addSaleOrder = useOpsStore((s) => s.addSaleOrder);
  const confirmSaleOrder = useOpsStore((s) => s.confirmSaleOrder);
  const addSaleDelivery = useOpsStore((s) => s.addSaleDelivery);
  const addWarehouseTransfer = useOpsStore((s) => s.addWarehouseTransfer);
  const addExpenseEntry = useOpsStore((s) => s.addExpenseEntry);
  const resellFromCustomer = useOpsStore((s) => s.resellFromCustomer);

  const enabledCodesRaw = useCurrencyStore((s) => s.enabledCodes);
  const enabledCodes = Array.isArray(enabledCodesRaw) ? enabledCodesRaw : [];

  const [v, setV] = useState<JournalFormValues>(() => initialJournalValues(type));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Form drafts intentionally reset when the selected journal action changes.
    if (editingTxn && editingTxn.transactionType === type) {
      setV({
        ...initialJournalValues(type),
        customerId: editingTxn.customerId ? String(editingTxn.customerId) : '',
        customerName: editingTxn.customerName,
        supplierId: editingTxn.supplierId ? String(editingTxn.supplierId) : '',
        supplierName: editingTxn.supplierName,
        contractId: editingTxn.contractId ? String(editingTxn.contractId) : '',
        partyId: editingTxn.partyId ? String(editingTxn.partyId) : '',
        amount: editingTxn.amount ? String(editingTxn.amount) : '',
        currency: editingTxn.currency || 'USD',
        description: editingTxn.description || '',
        cashLabel: editingTxn.paymentLines?.[0]?.accountLabel,
        paymentMethod: (editingTxn.paymentLines?.[0]?.method as 'cash' | 'bank' | 'exchange') || 'cash',
      });
    } else {
      setV({
        ...initialJournalValues(type),
        ...(type === 'CONTRACT_EXPENSE'
          ? {
              expenseBook: 'goods' as const,
              contractId: initialContractId || '',
              partyId: initialPartyId || '',
            }
          : {}),
      });
    }
    setErrors({});
    setMsg('');
  }, [type, initialContractId, initialPartyId, editingTxn]);

  useEffect(() => {
    if (canFallbackToLocalStore()) return;
    const companyKey = (company || 'arya') as 'arya' | 'turkmen';
    void (async () => {
      const [custRes, supRes] = await Promise.all([
        fetchCustomers({ companyKey, pageSize: 200, isActive: true }),
        fetchSuppliers({ companyKey, pageSize: 200, isActive: true }),
      ]);
      if (custRes.ok && custRes.data.items.length) {
        cacheCustomersFromApi(custRes.data.items);
      }
      if (supRes.ok && supRes.data.items.length) {
        cacheSuppliersFromApi(supRes.data.items);
      }
    })();
  }, [company, cacheCustomersFromApi, cacheSuppliersFromApi]);

  const set = (patch: Partial<JournalFormValues>) =>
    setV((prev) => ({ ...prev, ...patch }));

  const customerOpts = useMemo(
    () => customers.map((c) => ({ value: String(c.id), label: c.name })),
    [customers]
  );
  const supplierOpts = useMemo(
    () => suppliers.map((s) => ({ value: String(s.id), label: s.name })),
    [suppliers]
  );
  const contractOpts = useMemo(
    () =>
      contracts
        .filter((c) => matchesCompany(c.company, company))
        .filter((c) => !v.supplierId || c.supplierId === Number(v.supplierId))
        .map((c) => ({
          value: String(c.id),
          label: `${c.number} · ${c.supplierName}`,
        })),
    [contracts, company, v.supplierId]
  );
  const partyOpts = useMemo(
    () =>
      partiesList
        .filter((p) => !v.contractId || Number(p.contractId) === Number(v.contractId))
        .map((p) => ({
          value: String(p.id),
          label: String(p.number || p.name || p.id),
        })),
    [partiesList, v.contractId]
  );
  const currencyOpts = useMemo(
    () => enabledCodes.map((c) => ({ value: c, label: c })),
    [enabledCodes]
  );
  const method = (v.paymentMethod || 'cash') as 'cash' | 'bank' | 'exchange';
  const accountOpts = useMemo(
    () => paymentSourceOptions(method, locale, (company || 'arya') as 'arya' | 'turkmen'),
    [method, locale, company]
  );
  const cashOpts = useMemo(
    () => paymentSourceOptions('cash', locale, (company || 'arya') as 'arya' | 'turkmen'),
    [locale, company]
  );
  const bankOpts = useMemo(() => paymentSourceOptions('bank', locale), [locale]);

  const whOpts = useMemo(
    () =>
      warehouses
        .filter((w) => matchesCompany(w.company, company))
        .map((w) => ({ value: String(w.id), label: w.name })),
    [warehouses, company]
  );
  const productOpts = useMemo(
    () =>
      MASTER_PRODUCTS.filter((p) => p.active !== false).map((p) => ({
        value: p.code,
        label: locale === 'en' ? p.nameEn : p.name,
      })),
    [locale]
  );
  const unitOpts = (MEASUREMENT_UNITS ?? []).map((u) => ({
    value: locale === 'en' ? u.en : u.fa,
    label: locale === 'en' ? u.en : u.fa,
  }));

  const selectedCustomer = customers.find((c) => c.id === Number(v.customerId));
  const customerBal = selectedCustomer
    ? Number(selectedCustomer.companies?.[company as 'arya' | 'turkmen']?.cashBalance) || 0
    : 0;

  const customerReceivables = useMemo(
    () =>
      v.customerId
        ? openReceivablesForCustomer(
            Number(v.customerId),
            saleOrders,
            businessTransactions,
            company || undefined
          )
        : [],
    [v.customerId, saleOrders, businessTransactions, company]
  );

  const customerAdvanceBal = useMemo(
    () =>
      v.customerId
        ? customerReceiptAdvance(businessTransactions, Number(v.customerId))
        : 0,
    [v.customerId, businessTransactions]
  );

  const lastReceipt = useMemo(
    () =>
      v.customerId ? lastCustomerReceipt(businessTransactions, Number(v.customerId)) : null,
    [v.customerId, businessTransactions]
  );

  const selectedContract = contracts.find((c) => c.id === Number(v.contractId));
  const contractFinance = useMemo(() => {
    if (!selectedContract) return null;
    return computeContractFinance({
      contract: selectedContract,
      invoices: purchaseInvoices,
      payments: contractPayments,
      businessTransactions,
    });
  }, [selectedContract, purchaseInvoices, contractPayments, businessTransactions]);

  const contractOpenInvoices = useMemo(() => {
    if (!v.contractId) return [];
    return purchaseInvoices.filter(
      (i) =>
        i.contractId === Number(v.contractId) &&
        i.status !== 'cancelled' &&
        (Number(i.amount) || 0) - (Number(i.paid) || 0) > 0.01
    );
  }, [purchaseInvoices, v.contractId]);

  const openSales = useMemo(
    () =>
      saleOrders.filter(
        (o) =>
          matchesCompany(o.company, company) &&
          o.status !== 'cancelled' &&
          o.status !== 'draft' &&
          saleRemaining(o) > 0.0001 &&
          (!v.customerId || o.customerId === Number(v.customerId))
      ),
    [saleOrders, company, v.customerId]
  );

  const lotsForWh = useMemo(
    () =>
      stockLots.filter(
        (l) =>
          matchesCompany(l.company, company) &&
          l.status === 'active' &&
          (!v.warehouseId || l.warehouseId === Number(v.warehouseId)) &&
          (!v.productCode || l.productCode === v.productCode)
      ),
    [stockLots, company, v.warehouseId, v.productCode]
  );

  const selectedLot = stockLots.find((l) => l.id === Number(v.stockLotId));
  const selectedSale = saleOrders.find((o) => o.id === Number(v.saleOrderId));

  const resetSoft = () => {
    setV({
      type,
      currency: 'USD',
      paymentMethod: v.paymentMethod || 'cash',
      unit: 'تن',
      gjLines: [
        { account: '', debit: '', credit: '', currency: 'USD' },
        { account: '', debit: '', credit: '', currency: 'USD' },
      ],
      keepOnAccount: false,
      customerId: saveAndNew ? '' : v.customerId,
      customerName: saveAndNew ? '' : v.customerName,
    });
    setErrors({});
  };

  const save = async () => {
    setBusy(true);
    const companyKey = (company || 'arya') as 'arya' | 'turkmen';
    const formValues = { ...v, type };
    const idempotencyKey = `jr:${type}:${dayIso}:${Date.now()}`;

    if (PG_FINANCIAL_TYPES.has(type)) {
      const pgPayload = journalValuesToPgPayload(type, companyKey, dayIso, formValues, idempotencyKey);
      if (pgPayload) {
        if (editingTxn?.id) {
          const voided = await voidTransactionViaApi(editingTxn.id);
          if (!voided.ok && !canFallbackToLocalStore()) {
            setBusy(false);
            setMsg(voided.error || tx('حذف ثبت قبلی ناموفق بود', 'Could not replace previous entry'));
            onSaved({ ok: false, message: voided.error || 'void failed' });
            return;
          }
        }
        const apiResult = await postTransactionViaApi(pgPayload);
        setBusy(false);
        if (apiResult.ok) {
          const result: SubmitResult = {
            ok: true,
            message: apiResult.transactionNumber || 'Posted',
            txnId: apiResult.transactionId,
          };
          setMsg(result.message);
          setErrors({});
          onSaved(result);
          if (saveAndNew) resetSoft();
          onCancelEdit?.();
          return;
        }
        if (apiResult.error && !isApiUnavailableError(apiResult.error)) {
          setMsg(apiResult.error);
          setErrors({});
          onSaved({ ok: false, message: apiResult.error });
          return;
        }
        if (!canFallbackToLocalStore()) {
          setMsg(SERVER_UNAVAILABLE_MSG);
          setErrors({});
          onSaved({ ok: false, message: SERVER_UNAVAILABLE_MSG });
          return;
        }
        // Fall through to ops-store only when ALLOW_LOCAL_DEMO_FALLBACK=true
      }
    }

    if (LOCAL_ONLY_JOURNAL_TYPES.has(type) && !canFallbackToLocalStore()) {
      setBusy(false);
      setMsg(SERVER_REQUIRED_MSG);
      setErrors({});
      onSaved({ ok: false, message: SERVER_REQUIRED_MSG });
      return;
    }

    const result = submitJournalAction(
      {
        company: companyKey,
        date: dayIso,
        createBusinessTransaction: createBusinessTransaction as never,
        addSaleOrder: addSaleOrder as never,
        confirmSaleOrder,
        addSaleDelivery: addSaleDelivery as never,
        addWarehouseTransfer: addWarehouseTransfer as never,
        addExpenseEntry: addExpenseEntry as never,
        resellFromCustomer: resellFromCustomer as never,
      },
      formValues
    );
    setBusy(false);
    if (!result.ok) {
      setErrors(result.fieldErrors || {});
      setMsg(result.message);
      onSaved(result);
      return;
    }
    setMsg(result.message);
    setErrors({});
    onSaved(result);
    if (saveAndNew) resetSoft();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      save();
      return;
    }
    if (e.key !== 'Enter' || e.shiftKey) return;
    const form = formRef.current;
    if (!form) return;
    const focusable = Array.from(
      form.querySelectorAll<HTMLElement>(
        'input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button[data-save]'
      )
    ).filter((el) => el.offsetParent !== null);
    const idx = focusable.indexOf(e.target as HTMLElement);
    if (idx < 0) return;
    e.preventDefault();
    if (idx >= focusable.length - 1) {
      save();
    } else {
      focusable[idx + 1]?.focus();
    }
  };

  if (!action) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-[var(--text-muted)]">
        {tx('این نوع عملیات در فرم روزنامچه تعریف نشده است.', 'This journal action is not available.')}
      </p>
    );
  }

  const accountLabelForMethod = (mode: 'receive' | 'pay' = 'receive') => {
    if (mode === 'pay') {
      if (method === 'cash') return tx('صندوق پرداخت', 'Paying cash account');
      if (method === 'bank') return tx('حساب بانکی پرداخت', 'Paying bank account');
      return tx('صرافی پرداخت‌کننده', 'Paying exchange house');
    }
    if (method === 'cash') return tx('صندوق دریافت', 'Receiving cash account');
    if (method === 'bank') return tx('حساب بانکی دریافت', 'Receiving bank account');
    return tx('صرافی دریافت‌کننده', 'Receiving exchange house');
  };

  const moneyAccountFields = (opts?: { source?: boolean; pay?: boolean; inline?: boolean }) => {
    const accountLabel = opts?.source
      ? tx('حساب مبدأ', 'Source account')
      : opts?.pay
        ? accountLabelForMethod('pay')
        : accountLabelForMethod('receive');
    const fieldProps = opts?.inline ? { inline: true as const } : {};
    return (
      <>
        <Field label={tx('روش', 'Method')} error={errors.paymentMethod} required {...fieldProps}>
          <SearchableSelect
            value={method}
            onChange={(val) =>
              set({
                paymentMethod: val as 'cash' | 'bank' | 'exchange',
                cashLabel: '',
                sourceAccount: '',
              })
            }
            options={[
              { value: 'cash', label: tx('صندوق', 'Cash') },
              { value: 'bank', label: tx('بانک', 'Bank') },
              { value: 'exchange', label: tx('صرافی', 'Exchange') },
            ]}
          />
        </Field>
        <Field label={accountLabel} error={errors.cashLabel} required {...fieldProps} className={opts?.inline ? 'min-w-[11rem]' : undefined}>
          <SearchableSelect
            value={v.cashLabel || ''}
            onChange={(val) => set({ cashLabel: val, sourceAccount: val })}
            options={accountOpts}
            placeholder={tx('انتخاب حساب…', 'Select account…')}
          />
        </Field>
      </>
    );
  };

  const saveBtn = (
    <FormActions>
      {editingTxn ? (
        <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={() => onCancelEdit?.()}>
          {tx('انصراف از ویرایش', 'Cancel edit')}
        </Button>
      ) : null}
      <Button
        type="button"
        data-save
        disabled={busy}
        onClick={save}
        className="h-10 rounded-lg bg-[var(--accent)] px-6 text-white hover:bg-[var(--accent-hover)]"
      >
        {editingTxn ? tx('ذخیره تغییرات', 'Save changes') : tx('ثبت', 'Save')}
      </Button>
    </FormActions>
  );

  let body: ReactNode = null;
  let bodyAfterAlloc: ReactNode = null;
  let allocBelow: ReactNode = null;
  let contextBelow: ReactNode = null;

  // ─── Customer receipt ───
  if (type === 'CUSTOMER_RECEIPT') {
    body = (
      <>
        <Field label={tx('مشتری', 'Customer')} error={errors.customerId} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.customerId || ''}
            onChange={(id) => {
              const c = customers.find((x) => x.id === Number(id));
              set({
                customerId: id,
                customerName: c?.name,
                allocations: undefined,
                keepOnAccount: false,
              });
            }}
            options={customerOpts}
            placeholder={tx('انتخاب مشتری…', 'Select customer…')}
          />
        </Field>
        <Field label={tx('مبلغ', 'Amount')} error={errors.amount} required inline className="w-[9.5rem]">
          <Input
            className={jfField}
            inputMode="decimal"
            value={v.amount || ''}
            onChange={(e) => set({ amount: e.target.value })}
          />
        </Field>
        {moneyAccountFields({ inline: true })}
        <Field label={tx('شرح', 'Description')} inline className={formFieldGrow}>
          <Input
            className={jfField}
            value={v.description || ''}
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>
        <MoreDetails compact>
          <Field label={tx('ارز', 'Currency')}>
            <SearchableSelect
              value={v.currency || 'USD'}
              onChange={(c) => set({ currency: c })}
              options={currencyOpts}
            />
          </Field>
          <Field label={tx('تاریخ', 'Date')}>
            <PreferredDateInput value={dayIso} onChange={onDayChange} className={jfField} />
          </Field>
          <Field label={tx('شماره مرجع', 'Reference')}>
            <Input
              className={jfField}
              value={v.reference || ''}
              onChange={(e) => set({ reference: e.target.value })}
            />
          </Field>
        </MoreDetails>
      </>
    );
    contextBelow =
      selectedCustomer ? (
        <FormInset>
          <TransactionContextCard
            compact
            title={selectedCustomer.name}
            subtitle={tx('وضعیت حساب مشتری', 'Customer account context')}
            stats={[
              moneyStat(tx('کل بدهی / مانده', 'Total receivable'), Math.max(0, customerBal), v.currency || 'USD', {
                emphasize: true,
                tone: customerBal > 0 ? 'warning' : 'default',
              }),
              {
                label: tx('بل‌ها / فروش‌های باز', 'Open sales'),
                value: String(customerReceivables.length),
              },
              moneyStat(tx('پیش‌پرداخت مشتری', 'Customer advance'), customerAdvanceBal, v.currency || 'USD'),
              {
                label: tx('آخرین پرداخت', 'Last receipt'),
                value: lastReceipt
                  ? `${formatCurrency(lastReceipt.amount)} · ${daysSince(lastReceipt.date)} ${tx('روز قبل', 'days ago')}`
                  : '—',
              },
            ]}
          />
        </FormInset>
      ) : null;
    allocBelow = v.customerId ? (
      <FormSection title={tx('تخصیص مطالبات', 'Receivable allocation')}>
      <CustomerReceiptAllocPanel
          embedded
        receivables={customerReceivables}
        paymentAmount={Number(v.amount) || 0}
        currency={v.currency || 'USD'}
        onAllocationsChange={(lines, meta) => {
          const firstSale = lines.find((l) => l.kind === 'sale');
          set({
            allocations: lines,
            overAllocated: meta.overAllocated || !meta.currenciesOk,
            remaining: meta.remaining,
            keepOnAccount: meta.keepOnAccount,
            saleOrderId: firstSale?.saleOrderId ? String(firstSale.saleOrderId) : v.saleOrderId,
            currency:
              customerReceivables.find((r) => r.saleOrderId === firstSale?.saleOrderId)?.currency ||
              v.currency ||
              'USD',
          });
        }}
      />
      </FormSection>
    ) : null;
    bodyAfterAlloc = null;
  }

  // ─── Customer payment (refund) ───
  else if (type === 'CUSTOMER_PAYMENT') {
    body = (
      <>
        <Field label={tx('مشتری', 'Customer')} error={errors.customerId} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.customerId || ''}
            onChange={(id) => {
              const c = customers.find((x) => x.id === Number(id));
              set({ customerId: id, customerName: c?.name });
            }}
            options={customerOpts}
          />
        </Field>
        <Field label={tx('مبلغ', 'Amount')} error={errors.amount} required inline className="w-[9.5rem]">
          <Input
            className={jfField}
            inputMode="decimal"
            value={v.amount || ''}
            onChange={(e) => set({ amount: e.target.value })}
          />
        </Field>
        <Field label={tx('ارز', 'Currency')} inline className="w-[7rem]">
          <SearchableSelect
            value={v.currency || 'USD'}
            onChange={(c) => set({ currency: c })}
            options={currencyOpts}
          />
        </Field>
        {moneyAccountFields({ pay: true, inline: true })}
        <Field label={tx('دلیل', 'Reason')} inline className="min-w-[9rem]">
          <Input
            className={jfField}
            value={v.reason || ''}
            onChange={(e) => set({ reason: e.target.value })}
          />
        </Field>
        <Field label={tx('شرح', 'Description')} inline className={formFieldGrow}>
          <Input
            className={jfField}
            value={v.description || ''}
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>
        <MoreDetails compact>
          <Field label={tx('تاریخ', 'Date')}>
            <PreferredDateInput value={dayIso} onChange={onDayChange} className={jfField} />
          </Field>
        </MoreDetails>
      </>
    );
    contextBelow = selectedCustomer ? (
      <ContextBanner tone={customerBal >= 0 ? 'info' : 'warning'}>
        {tx('مانده فعلی', 'Current balance')}:{' '}
        <strong className="num">{formatCurrency(Math.abs(customerBal))}</strong>
      </ContextBanner>
    ) : null;
  }

  // ─── Supplier payment / contract payment ───
  else if (type === 'SUPPLIER_PAYMENT' || type === 'CONTRACT_PAYMENT') {
    const outstandingPayable =
      contractFinance?.outstandingInvoices || contractFinance?.currentDebt || 0;
    const contractCurrency = selectedContract?.currency || v.currency || 'USD';
    body = (
      <>
        <Field label={tx('تأمین‌کننده', 'Supplier')} error={errors.supplierId} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.supplierId || ''}
            onChange={(id) => {
              const s = suppliers.find((x) => x.id === Number(id));
              set({
                supplierId: id,
                supplierName: s?.name,
                contractId: type === 'CONTRACT_PAYMENT' ? v.contractId : '',
                contractNumber: type === 'CONTRACT_PAYMENT' ? v.contractNumber : '',
              });
            }}
            options={supplierOpts}
            placeholder={tx('جستجوی تأمین‌کننده…', 'Search supplier…')}
          />
        </Field>
        <Field
          label={tx('قرارداد', 'Contract')}
          error={errors.contractId}
          required={type === 'CONTRACT_PAYMENT'}
          inline
          className={formFieldGrow}
        >
          <SearchableSelect
            value={v.contractId || ''}
            onChange={(id) => {
              const c = contracts.find((x) => x.id === Number(id));
              set({
                contractId: id,
                contractNumber: c?.number,
                supplierId: c ? String(c.supplierId) : v.supplierId,
                supplierName: c?.supplierName || v.supplierName,
                currency: c?.currency || 'USD',
                keepOnAccount: false,
              });
            }}
            options={[{ value: '', label: '—' }, ...contractOpts]}
          />
        </Field>
        <Field
          label={tx('مبلغ پرداخت', 'Payment amount')}
          error={errors.amount}
          required
          inline
          className="w-[9.5rem]"
        >
          <Input
            className={jfField}
            inputMode="decimal"
            value={v.amount || ''}
            onChange={(e) => set({ amount: e.target.value })}
          />
        </Field>
        <Field label={tx('ارز', 'Currency')} inline className="w-[7rem]">
          <Input className={jfField} value={v.currency || contractCurrency} readOnly />
        </Field>
      </>
    );
    contextBelow =
      selectedContract && contractFinance ? (
        <FormInset>
          <TransactionContextCard
            compact
            title={`${tx('وضعیت مالی قرارداد', 'Contract finance')} ${selectedContract.number}`}
            stats={[
              moneyStat(tx('ارزش قرارداد', 'Contract value'), contractFinance.contractValue, contractCurrency),
              moneyStat(
                tx('مانده قابل پرداخت فعلی', 'Current payable outstanding'),
                outstandingPayable,
                contractCurrency,
                { emphasize: true, tone: 'accent' }
              ),
            ]}
          />
        </FormInset>
      ) : null;
    allocBelow =
      v.supplierId || v.contractId ? (
        <SupplierPaymentAllocPanel
          supplierId={Number(v.supplierId) || null}
          paymentAmount={Number(v.amount) || 0}
          preferredContractId={Number(v.contractId) || null}
          currency={v.currency || contractCurrency}
          contractMode={type === 'CONTRACT_PAYMENT'}
          onAllocationsChange={(lines, meta) => {
            set({
              allocations: lines as Array<Omit<TransactionAllocationLine, 'id'>>,
              overAllocated: meta.overAllocated,
              remaining: meta.remaining,
              keepOnAccount: meta.keepOnAccount,
            });
          }}
        />
      ) : null;
    bodyAfterAlloc = (
      <>
        {moneyAccountFields({ pay: true, inline: true })}
        <Field label={tx('شرح', 'Description')} inline className={formFieldGrow}>
          <Input
            className={jfField}
            value={v.description || ''}
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>
        <MoreDetails compact>
          <Field label={tx('تاریخ', 'Date')}>
            <PreferredDateInput value={dayIso} onChange={onDayChange} className={jfField} />
          </Field>
          <Field label={tx('تغییر ارز (اختیاری)', 'Override currency')}>
            <SearchableSelect
              value={v.currency || contractCurrency}
              onChange={(c) => set({ currency: c })}
              options={currencyOpts}
            />
          </Field>
          <Field label={tx('شماره مرجع', 'Reference')}>
            <Input
              className={jfField}
              value={v.reference || ''}
              onChange={(e) => set({ reference: e.target.value })}
            />
          </Field>
        </MoreDetails>
      </>
    );
  }

  // ─── Supplier receipt (refund) ───
  else if (type === 'SUPPLIER_RECEIPT') {
    contextBelow = (
        <ContextBanner tone="info">
          {tx(
            'برای Refund / بازگشت اعتبار از تأمین‌کننده استفاده شود.',
            'Use for supplier refunds / credit returns.'
          )}
        </ContextBanner>
    );
    body = (
      <>
        <Field label={tx('تأمین‌کننده', 'Supplier')} error={errors.supplierId} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.supplierId || ''}
            onChange={(id) => {
              const s = suppliers.find((x) => x.id === Number(id));
              set({ supplierId: id, supplierName: s?.name });
            }}
            options={supplierOpts}
          />
        </Field>
        <Field label={tx('مبلغ', 'Amount')} error={errors.amount} required inline className="w-[9.5rem]">
          <Input className={jfField} inputMode="decimal" value={v.amount || ''} onChange={(e) => set({ amount: e.target.value })} />
        </Field>
        <Field label={tx('ارز', 'Currency')} inline className="w-[7rem]">
          <SearchableSelect value={v.currency || 'USD'} onChange={(c) => set({ currency: c })} options={currencyOpts} />
        </Field>
        <Field label={tx('حساب مقصد', 'Destination account')} error={errors.cashLabel} required inline className="min-w-[11rem]">
          <SearchableSelect
            value={v.cashLabel || ''}
            onChange={(val) => set({ cashLabel: val })}
            options={[...cashOpts, ...bankOpts]}
          />
        </Field>
        <Field label={tx('دلیل', 'Reason')} inline className={formFieldGrow}>
          <Input className={jfField} value={v.reason || ''} onChange={(e) => set({ reason: e.target.value })} />
        </Field>
        <MoreDetails compact>
          <Field label={tx('مرجع', 'Reference')}>
            <Input className={jfField} value={v.reference || ''} onChange={(e) => set({ reference: e.target.value })} />
          </Field>
          <Field label={tx('شرح', 'Description')}>
            <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
          </Field>
        </MoreDetails>
      </>
    );
  }

  // ─── Cash / bank transfer ───
  else if (type === 'CASH_TRANSFER' || type === 'BANK_TRANSFER') {
    const opts = type === 'CASH_TRANSFER' ? cashOpts : bankOpts;
    body = (
      <>
        <Field label={tx('حساب مبدأ', 'From account')} error={errors.sourceAccount} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.sourceAccount || ''}
            onChange={(val) => set({ sourceAccount: val })}
            options={opts}
          />
        </Field>
        <Field label={tx('حساب مقصد', 'To account')} error={errors.destAccount} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.destAccount || ''}
            onChange={(val) => set({ destAccount: val })}
            options={opts}
          />
        </Field>
        <Field label={tx('مبلغ', 'Amount')} error={errors.amount} required inline className="w-[9.5rem]">
          <Input className={jfField} inputMode="decimal" value={v.amount || ''} onChange={(e) => set({ amount: e.target.value })} />
        </Field>
        <Field label={tx('ارز', 'Currency')} inline className="w-[7rem]">
          <SearchableSelect value={v.currency || 'USD'} onChange={(c) => set({ currency: c })} options={currencyOpts} />
        </Field>
        {type === 'BANK_TRANSFER' ? (
          <Field label={tx('کارمزد', 'Fee')} inline className="w-[8rem]">
            <Input className={jfField} inputMode="decimal" value={v.transferFee || ''} onChange={(e) => set({ transferFee: e.target.value })} />
          </Field>
        ) : null}
        <Field label={tx('شرح', 'Description')} inline className={formFieldGrow}>
          <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <MoreDetails compact>
          <Field label={tx('شماره مرجع', 'Reference')}>
            <Input className={jfField} value={v.reference || ''} onChange={(e) => set({ reference: e.target.value })} />
          </Field>
          <Field label={tx('تاریخ', 'Date')}>
            <PreferredDateInput value={dayIso} onChange={onDayChange} className={jfField} />
          </Field>
        </MoreDetails>
      </>
    );
  }

  // ─── FX removed from journal quick ops (manage in Exchange module) ───
  else if (type === 'CURRENCY_EXCHANGE') {
    body = (
      <ContextBanner tone="warning">
        {tx(
          'تبدیل ارز از روزنامچه حذف شده — از بخش صرافی استفاده کنید.',
          'FX conversion was removed from Journal — use the Exchange module.'
        )}
      </ContextBanner>
    );
  }

  // ─── Expense ───
  else if (type === 'EXPENSE') {
    body = (
      <>
        <Field label={tx('دسته مصرف', 'Expense category')} error={errors.expenseCategory} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.expenseCategory || ''}
            onChange={(val) => set({ expenseCategory: val, expenseBook: 'misc' })}
            options={(Array.isArray(EXPENSE_CATS) ? EXPENSE_CATS : []).map((x) => ({
              value: String(x),
              label: String(x),
            }))}
          />
        </Field>
        <Field label={tx('مبلغ', 'Amount')} error={errors.amount} required inline className="w-[9.5rem]">
          <Input className={jfField} inputMode="decimal" value={v.amount || ''} onChange={(e) => set({ amount: e.target.value })} />
        </Field>
        <Field label={tx('ارز', 'Currency')} inline className="w-[7rem]">
          <SearchableSelect value={v.currency || 'USD'} onChange={(c) => set({ currency: c })} options={currencyOpts} />
        </Field>
        <Field label={tx('حساب پرداخت', 'Payment account')} required inline className="min-w-[11rem]">
          <SearchableSelect
            value={v.cashLabel || ''}
            onChange={(val) => set({ cashLabel: val, sourceAccount: val })}
            options={[...cashOpts, ...bankOpts]}
          />
        </Field>
        <Field label={tx('شرح', 'Description')} inline className={formFieldGrow}>
          <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <MoreDetails compact>
          <Field label={tx('قرارداد', 'Contract')}>
            <SearchableSelect
              value={v.contractId || ''}
              onChange={(id) => {
                const c = contracts.find((x) => x.id === Number(id));
                set({ contractId: id, contractNumber: c?.number });
              }}
              options={[{ value: '', label: '—' }, ...contractOpts]}
            />
          </Field>
        </MoreDetails>
      </>
    );
  }

  // ─── Party / contract expense (landed cost) ───
  else if (type === 'CONTRACT_EXPENSE') {
    body = (
      <>
        <Field label={tx('قرارداد', 'Contract')} error={errors.contractId} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.contractId || ''}
            onChange={(id) => {
              const c = contracts.find((x) => x.id === Number(id));
              set({ contractId: id, contractNumber: c?.number, partyId: '' });
            }}
            options={contractOpts}
          />
        </Field>
        <Field label={tx('پارتی', 'Party')} error={errors.partyId} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.partyId || ''}
            onChange={(id) => set({ partyId: id })}
            options={partyOpts}
            placeholder={tx('انتخاب پارتی…', 'Select party…')}
          />
        </Field>
        <Field label={tx('نوع مصرف', 'Expense type')} error={errors.expenseCategory} required inline className="min-w-[10rem]">
          <SearchableSelect
            value={v.expenseCategory || ''}
            onChange={(val) => set({ expenseCategory: val, expenseBook: 'goods' })}
            options={(Array.isArray(EXPENSE_CATS) ? EXPENSE_CATS : []).map((x) => ({
              value: String(x),
              label: String(x),
            }))}
          />
        </Field>
        <Field label={tx('مبلغ', 'Amount')} error={errors.amount} required inline className="w-[9.5rem]">
          <Input className={jfField} inputMode="decimal" value={v.amount || ''} onChange={(e) => set({ amount: e.target.value })} />
        </Field>
        <Field label={tx('ارز', 'Currency')} inline className="w-[7rem]">
          <SearchableSelect value={v.currency || 'USD'} onChange={(c) => set({ currency: c })} options={currencyOpts} />
        </Field>
        <Field label={tx('حساب پرداخت', 'Payment account')} required inline className="min-w-[11rem]">
          <SearchableSelect
            value={v.cashLabel || ''}
            onChange={(val) => set({ cashLabel: val, sourceAccount: val })}
            options={[...cashOpts, ...bankOpts]}
          />
        </Field>
        <Field label={tx('شرح', 'Description')} inline className={formFieldGrow}>
            <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <MoreDetails compact>
          <Field label={tx('تاریخ', 'Date')}>
            <PreferredDateInput value={dayIso} onChange={onDayChange} className={jfField} />
          </Field>
          <Field label={tx('مرجع', 'Reference')}>
            <Input className={jfField} value={v.reference || ''} onChange={(e) => set({ reference: e.target.value })} />
          </Field>
        </MoreDetails>
      </>
    );
  }

  // ─── General journal ───
  else if (type === 'GENERAL_JOURNAL') {
    const lines = v.gjLines || [];
    const debit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
    const credit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
    body = (
      <>
        <ContextBanner tone="warning">
          {tx(
            'فقط برای حسابدار. برای فروش، پرداخت، تحویل یا مصرف از Type مربوطه استفاده کنید.',
            'Accountant only. Do not use for sale, payment, delivery, or expense.'
          )}
        </ContextBanner>
        <Field label={tx('تاریخ', 'Date')}>
          <PreferredDateInput value={dayIso} onChange={onDayChange} />
        </Field>
        <Field label={tx('شرح', 'Description')} error={errors.description} required>
          <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <div className="space-y-2">
          <p className="text-xs font-bold text-[var(--text-secondary)]">{tx('سطرهای حسابداری', 'Accounting lines')}</p>
          {lines.map((line, i) => (
            <div key={i} className="grid gap-2 rounded-xl border border-[var(--border)] p-2.5">
              <Input
                className={jfField}
                placeholder={tx('حساب', 'Account')}
                value={line.account}
                onChange={(e) => {
                  const next = [...lines];
                  next[i] = { ...line, account: e.target.value };
                  set({ gjLines: next });
                }}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  className={jfField}
                  placeholder={tx('بدهکار', 'Debit')}
                  inputMode="decimal"
                  value={line.debit}
                  onChange={(e) => {
                    const next = [...lines];
                    next[i] = { ...line, debit: e.target.value, credit: e.target.value ? '' : line.credit };
                    set({ gjLines: next });
                  }}
                />
                <Input
                  className={jfField}
                  placeholder={tx('بستانکار', 'Credit')}
                  inputMode="decimal"
                  value={line.credit}
                  onChange={(e) => {
                    const next = [...lines];
                    next[i] = { ...line, credit: e.target.value, debit: e.target.value ? '' : line.debit };
                    set({ gjLines: next });
                  }}
                />
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() =>
              set({
                gjLines: [...lines, { account: '', debit: '', credit: '', currency: 'USD' }],
              })
            }
          >
            + {tx('سطر', 'Line')}
          </Button>
          {errors.gjLines ? <p className="text-[11px] text-[var(--danger)]">{errors.gjLines}</p> : null}
          <LiveSummary
            rows={[
              { label: tx('جمع بدهکار', 'Total debit'), value: formatCurrency(debit) },
              { label: tx('جمع بستانکار', 'Total credit'), value: formatCurrency(credit) },
              {
                label: tx('تراز', 'Balance'),
                value: formatCurrency(Math.abs(debit - credit)),
                tone: Math.abs(debit - credit) < 0.01 ? 'text-[var(--success)]' : 'text-[var(--danger)]',
              },
            ]}
          />
        </div>
      </>
    );
  }

  // ─── Sale ───
  else if (type === 'CUSTOMER_SALE') {
    const qty = Number(v.qty) || 0;
    const price = Number(v.unitPrice) || 0;
    const avail = selectedLot ? lotAvailable(selectedLot.qty, selectedLot.reserved) : null;
    body = (
      <>
        <Field label={tx('مشتری', 'Customer')} error={errors.customerId} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.customerId || ''}
            onChange={(id) => {
              const c = customers.find((x) => x.id === Number(id));
              set({ customerId: id, customerName: c?.name });
            }}
            options={customerOpts}
          />
        </Field>
        <Field label={tx('محصول', 'Product')} error={errors.productCode} required inline className={formFieldGrow}>
          <SearchableSelect
            value={v.productCode || ''}
            onChange={(code) => {
              const p = MASTER_PRODUCTS.find((x) => x.code === code);
              set({
                productCode: code,
                productName: p ? (locale === 'en' ? p.nameEn : p.name) : code,
              });
            }}
            options={productOpts}
          />
        </Field>
        <Field label={tx('مقدار', 'Quantity')} error={errors.qty} required inline className="w-[8rem]">
          <Input className={jfField} inputMode="decimal" value={v.qty || ''} onChange={(e) => set({ qty: e.target.value })} />
        </Field>
        <Field label={tx('واحد', 'Unit')} inline className="w-[7rem]">
          <SearchableSelect value={v.unit || 'تن'} onChange={(u) => set({ unit: u })} options={unitOpts} />
        </Field>
        <Field label={tx('فی', 'Unit price')} inline className="w-[9rem]">
          <Input className={jfField} inputMode="decimal" value={v.unitPrice || ''} onChange={(e) => set({ unitPrice: e.target.value })} />
        </Field>
        <Field label={tx('ذخیره', 'Warehouse')} inline className={formFieldGrow}>
          <SearchableSelect
            value={v.warehouseId || ''}
            onChange={(id) => {
              const w = warehouses.find((x) => x.id === Number(id));
              set({ warehouseId: id, warehouseName: w?.name, stockLotId: '' });
            }}
            options={whOpts}
          />
        </Field>
        <MoreDetails compact>
          <Field label={tx('Lot', 'Stock lot')}>
          <SearchableSelect
            value={v.stockLotId || ''}
            onChange={(id) => {
              const lot = stockLots.find((x) => x.id === Number(id));
              set({
                stockLotId: id,
                productCode: lot?.productCode || v.productCode,
                productName: lot?.productName || v.productName,
                  warehouseId: lot ? String(lot.warehouseId) : v.warehouseId,
              });
            }}
            options={lotsForWh.map((l) => ({
              value: String(l.id),
                label: `${l.productName} · ${formatNumber(lotAvailable(l.qty, l.reserved), 1)} ${l.unit}`,
            }))}
          />
        </Field>
          <Field label={tx('شرح', 'Description')}>
            <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        </MoreDetails>
      </>
    );
    contextBelow =
      selectedLot && avail != null ? (
        <LiveSummary
          rows={[
            { label: tx('موجودی Lot', 'Lot available'), value: `${formatNumber(avail, 1)} ${selectedLot.unit}` },
            {
              label: tx('جمع فروش', 'Sale total'),
              value: formatCurrency(qty * price, v.currency || 'USD'),
            },
          ]}
        />
      ) : null;
  }

  // ─── Delivery ───
  else if (type === 'CUSTOMER_DELIVERY') {
    const rem = selectedSale ? saleRemaining(selectedSale) : 0;
    body = (
      <>
        <Field label={tx('مشتری', 'Customer')}>
          <SearchableSelect
            value={v.customerId || ''}
            onChange={(id) => {
              const c = customers.find((x) => x.id === Number(id));
              set({ customerId: id, customerName: c?.name, saleOrderId: '' });
            }}
            options={customerOpts}
          />
        </Field>
        <Field label={tx('فروش باز', 'Open sale')} error={errors.saleOrderId} required>
          <SearchableSelect
            value={v.saleOrderId || ''}
            onChange={(id) => {
              const o = saleOrders.find((x) => x.id === Number(id));
              set({
                saleOrderId: id,
                customerId: o ? String(o.customerId) : v.customerId,
                customerName: o?.customerName,
                productCode: o?.productCode,
                productName: o?.productName,
                unit: o?.unit,
                stockLotId: o?.stockLotId ? String(o.stockLotId) : '',
                warehouseId: o?.warehouseId ? String(o.warehouseId) : '',
                warehouseName: o?.warehouseName,
              });
            }}
            options={openSales.map((o) => ({
              value: String(o.id),
              label: `${o.code} · ${o.customerName} · ${formatNumber(saleRemaining(o), 1)} ${o.unit}`,
            }))}
          />
        </Field>
        {selectedSale ? (
          <ContextBanner tone="info">
            {selectedSale.productName} · {tx('فی', 'Price')}: {formatCurrency(selectedSale.unitPrice)} ·{' '}
            {tx('باقی تحویل', 'Remaining')}: {formatNumber(rem, 1)} {selectedSale.unit}
          </ContextBanner>
        ) : null}
        <Field label={tx('مقدار تحویل', 'Delivery qty')} error={errors.qty} required>
          <Input className={jfField} inputMode="decimal" value={v.qty || ''} onChange={(e) => set({ qty: e.target.value })} />
        </Field>
        <MoreDetails>
          <Field label={tx('وسیله / راننده', 'Vehicle / driver')}>
            <Input className={jfField} value={v.vehicle || ''} onChange={(e) => set({ vehicle: e.target.value })} />
          </Field>
          <Field label={tx('تاریخ', 'Date')}>
            <PreferredDateInput value={dayIso} onChange={onDayChange} />
          </Field>
          <Field label={tx('یادداشت', 'Notes')}>
            <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
          </Field>
        </MoreDetails>
      </>
    );
  }

  // ─── Warehouse transfer (NO money fields) ───
  else if (type === 'WAREHOUSE_TRANSFER') {
    const qty = Number(v.qty) || 0;
    const avail = selectedLot ? lotAvailable(selectedLot.qty, selectedLot.reserved) : null;
    body = (
      <>
        <Field label={tx('ذخیره مبدأ', 'Source warehouse')} error={errors.warehouseId} required>
          <SearchableSelect
            value={v.warehouseId || ''}
            onChange={(id) => {
              const w = warehouses.find((x) => x.id === Number(id));
              set({ warehouseId: id, warehouseName: w?.name, stockLotId: '' });
            }}
            options={whOpts}
          />
        </Field>
        <Field label={tx('ذخیره مقصد', 'Destination warehouse')} error={errors.destWarehouseId} required>
          <SearchableSelect
            value={v.destWarehouseId || ''}
            onChange={(id) => {
              const w = warehouses.find((x) => x.id === Number(id));
              set({ destWarehouseId: id, destWarehouseName: w?.name });
            }}
            options={whOpts}
          />
        </Field>
        <Field label={tx('محصول', 'Product')} error={errors.productCode} required>
          <SearchableSelect
            value={v.productCode || ''}
            onChange={(code) => {
              const p = MASTER_PRODUCTS.find((x) => x.code === code);
              set({
                productCode: code,
                productName: p ? (locale === 'en' ? p.nameEn : p.name) : code,
              });
            }}
            options={productOpts}
          />
        </Field>
        <Field label={tx('Stock Lot', 'Stock lot')}>
          <SearchableSelect
            value={v.stockLotId || ''}
            onChange={(id) => {
              const lot = stockLots.find((x) => x.id === Number(id));
              set({
                stockLotId: id,
                productCode: lot?.productCode || v.productCode,
                productName: lot?.productName || v.productName,
                unit: lot?.unit || v.unit,
              });
            }}
            options={lotsForWh.map((l) => ({
              value: String(l.id),
              label: `${l.productName} · ${formatNumber(lotAvailable(l.qty, l.reserved), 1)} ${l.unit}`,
            }))}
          />
        </Field>
        <Field label={tx('مقدار', 'Quantity')} error={errors.qty} required>
          <Input className={jfField} inputMode="decimal" value={v.qty || ''} onChange={(e) => set({ qty: e.target.value })} />
        </Field>
        {selectedLot && avail != null ? (
          <TransactionContextCard
            title={tx('موجودی انتقال', 'Transfer stock context')}
            stats={[
              qtyStat(tx('موجودی قابل انتقال', 'Available'), avail, selectedLot.unit, { emphasize: true }),
              qtyStat(tx('مقدار انتقال', 'Transfer'), qty, selectedLot.unit),
              qtyStat(tx('باقی‌مانده پس از ارسال', 'Remaining after'), Math.max(0, avail - qty), selectedLot.unit),
            ]}
          />
        ) : null}
        <Field label={tx('واحد', 'Unit')}>
          <SearchableSelect value={v.unit || 'تن'} onChange={(u) => set({ unit: u })} options={unitOpts} />
        </Field>
        <Field label={tx('تاریخ ارسال', 'Dispatch date')}>
          <PreferredDateInput value={dayIso} onChange={onDayChange} />
        </Field>
        <Field label={tx('مسئول تحویل', 'Handler')}>
          <Input className={jfField} value={v.handler || ''} onChange={(e) => set({ handler: e.target.value })} />
        </Field>
        <ContextBanner tone="neutral">
          {tx(
            'گردش کار: پیش‌نویس → ارسال → در راه → دریافت. موجودی مقصد فقط هنگام دریافت افزایش می‌یابد. بدون فیلد مبلغ/نقد.',
            'Workflow: Draft → Dispatched → In transit → Received. Destination stock rises only on receive. No money fields.'
          )}
        </ContextBanner>
        <MoreDetails>
          <Field label={tx('توضیحات', 'Notes')}>
            <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
          </Field>
        </MoreDetails>
      </>
    );
  }

  // ─── Stock adjustment ───
  else if (type === 'STOCK_ADJUSTMENT') {
    body = (
      <>
        <Field label={tx('ذخیره', 'Warehouse')}>
          <SearchableSelect
            value={v.warehouseId || ''}
            onChange={(id) => {
              const w = warehouses.find((x) => x.id === Number(id));
              set({ warehouseId: id, warehouseName: w?.name });
            }}
            options={whOpts}
          />
        </Field>
        <Field label={tx('Stock Lot', 'Stock lot')} error={errors.stockLotId} required>
          <SearchableSelect
            value={v.stockLotId || ''}
            onChange={(id) => {
              const lot = stockLots.find((x) => x.id === Number(id));
              set({
                stockLotId: id,
                productCode: lot?.productCode,
                productName: lot?.productName,
                unit: lot?.unit,
              });
            }}
            options={lotsForWh.map((l) => ({
              value: String(l.id),
              label: `${l.productName} · ${formatNumber(l.qty, 1)} ${l.unit}`,
            }))}
          />
        </Field>
        <Field label={tx('مقدار تعدیل (+/−)', 'Adjustment (+/−)')} error={errors.adjustmentDelta} required>
          <Input className={jfField} inputMode="decimal" value={v.adjustmentDelta || ''} onChange={(e) => set({ adjustmentDelta: e.target.value })} />
        </Field>
        <Field label={tx('دلیل', 'Reason')} error={errors.description} required>
          <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
        </Field>
      </>
    );
  }

  // ─── Purchase receipt ───
  else if (type === 'COMPANY_PURCHASE') {
    body = (
      <>
        <Field label={tx('تأمین‌کننده', 'Supplier')}>
          <SearchableSelect
            value={v.supplierId || ''}
            onChange={(id) => {
              const s = suppliers.find((x) => x.id === Number(id));
              set({ supplierId: id, supplierName: s?.name });
            }}
            options={supplierOpts}
          />
        </Field>
        <Field label={tx('محصول', 'Product')} required>
          <SearchableSelect
            value={v.productCode || ''}
            onChange={(code) => {
              const p = MASTER_PRODUCTS.find((x) => x.code === code);
              set({
                productCode: code,
                productName: p ? (locale === 'en' ? p.nameEn : p.name) : code,
              });
            }}
            options={productOpts}
          />
        </Field>
        <Field label={tx('مقدار', 'Qty')} error={errors.qty} required>
          <Input className={jfField} inputMode="decimal" value={v.qty || ''} onChange={(e) => set({ qty: e.target.value })} />
        </Field>
        <Field label={tx('ذخیره مقصد', 'Warehouse')} required>
          <SearchableSelect
            value={v.warehouseId || ''}
            onChange={(id) => {
              const w = warehouses.find((x) => x.id === Number(id));
              set({ warehouseId: id, warehouseName: w?.name });
            }}
            options={whOpts}
          />
        </Field>
        <Field label={tx('فی (اختیاری)', 'Unit price (optional)')}>
          <Input className={jfField} inputMode="decimal" value={v.unitPrice || ''} onChange={(e) => set({ unitPrice: e.target.value })} />
        </Field>
        <MoreDetails>
          <Field label={tx('شرح', 'Notes')}>
            <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
          </Field>
        </MoreDetails>
      </>
    );
  }

  // ─── Return / resale ───
  else if (type === 'CUSTOMER_RETURN') {
    body = (
      <>
        <Field label={tx('مشتری', 'Customer')} required>
          <SearchableSelect
            value={v.customerId || ''}
            onChange={(id) => {
              const c = customers.find((x) => x.id === Number(id));
              set({ customerId: id, customerName: c?.name });
            }}
            options={customerOpts}
          />
        </Field>
        <Field label={tx('محصول', 'Product')}>
          <SearchableSelect
            value={v.productCode || ''}
            onChange={(code) => {
              const p = MASTER_PRODUCTS.find((x) => x.code === code);
              set({
                productCode: code,
                productName: p ? (locale === 'en' ? p.nameEn : p.name) : code,
              });
            }}
            options={productOpts}
          />
        </Field>
        <Field label={tx('مقدار', 'Qty')} error={errors.qty} required>
          <Input className={jfField} inputMode="decimal" value={v.qty || ''} onChange={(e) => set({ qty: e.target.value })} />
        </Field>
        <Field label={tx('ذخیره مقصد', 'Warehouse')}>
          <SearchableSelect
            value={v.warehouseId || ''}
            onChange={(id) => {
              const w = warehouses.find((x) => x.id === Number(id));
              set({ warehouseId: id, warehouseName: w?.name });
            }}
            options={whOpts}
          />
        </Field>
        <MoreDetails>
          <Field label={tx('شرح', 'Notes')}>
            <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
          </Field>
        </MoreDetails>
      </>
    );
  } else if (type === 'CUSTOMER_RESALE') {
    const cgLots = customerGoodsLots.filter((l) => l.qtyRemaining > 0);
    body = (
      <>
        <Field label={tx('Lot نزد مشتری', 'Customer goods lot')} error={errors.sourceLotId} required>
          <SearchableSelect
            value={v.sourceLotId || ''}
            onChange={(id) => set({ sourceLotId: id })}
            options={cgLots.map((l) => ({
              value: String(l.id),
              label: `${l.customerName} · ${l.productName} · ${formatNumber(l.qtyRemaining, 1)} ${l.unit}`,
            }))}
          />
        </Field>
        <Field label={tx('مشتری مقصد', 'Target customer')} required>
          <SearchableSelect
            value={v.targetCustomerId || ''}
            onChange={(id) => {
              const c = customers.find((x) => x.id === Number(id));
              set({ targetCustomerId: id, targetCustomerName: c?.name });
            }}
            options={customerOpts}
          />
        </Field>
        <Field label={tx('مقدار', 'Qty')} error={errors.qty} required>
          <Input className={jfField} inputMode="decimal" value={v.qty || ''} onChange={(e) => set({ qty: e.target.value })} />
        </Field>
        <Field label={tx('فی فروش مجدد', 'Resale price')} required>
          <Input className={jfField} inputMode="decimal" value={v.resalePrice || ''} onChange={(e) => set({ resalePrice: e.target.value })} />
        </Field>
        <MoreDetails>
          <Field label={tx('شرح', 'Notes')}>
            <Input className={jfField} value={v.description || ''} onChange={(e) => set({ description: e.target.value })} />
          </Field>
        </MoreDetails>
      </>
    );
  }

  return (
    <form
      ref={formRef}
      className="journal-form w-full rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--card-bg)] p-4 sm:p-6"
      onKeyDown={onKeyDown}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <FormShell action={action}>
        <FormTrain>
          {body}
          {bodyAfterAlloc}
          {saveBtn}
        </FormTrain>
        {contextBelow || allocBelow ? (
          <FormBelow>
            {contextBelow}
            {allocBelow}
          </FormBelow>
        ) : null}
        {msg ? (
          <p
            className={cn(
              'mt-3 text-[13px] font-medium leading-6',
              Object.keys(errors).length ? 'text-[var(--danger)]' : 'text-[var(--success)]'
            )}
          >
            {msg}
          </p>
        ) : null}
        <p className="journal-form-kbd-hint mt-1.5 text-[11px] leading-5 text-[var(--text-muted)]">
          Ctrl/⌘+Enter · {tx('Enter = فیلد بعد', 'Enter = next field')}
        </p>
      </FormShell>
    </form>
  );
}
