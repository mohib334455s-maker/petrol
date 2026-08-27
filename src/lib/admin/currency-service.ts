import { getAdminStore, mutateAdminStore, newId, pushAudit } from '@/lib/admin/file-store';
import type { CurrencyRateConfig } from '@/lib/admin/types';

export async function listCurrencies() {
  const store = await getAdminStore();
  return { currencies: store.currencies, history: store.currencyHistory, settings: store.settings };
}

export async function upsertCurrency(input: CurrencyRateConfig, userName: string) {
  return mutateAdminStore((store) => {
    const idx = store.currencies.findIndex((c) => c.code === input.code);
    const prev = idx >= 0 ? store.currencies[idx] : null;
    if (input.isBaseCurrency) {
      store.currencies.forEach((c) => {
        c.isBaseCurrency = c.code === input.code;
      });
      store.settings.baseCurrency = input.code;
    }
    if (idx >= 0) store.currencies[idx] = input;
    else store.currencies.push(input);

    if (prev && prev.fixedRate !== input.fixedRate && input.fixedRate != null) {
      store.currencyHistory.unshift({
        id: newId('fxh'),
        currencyCode: input.code,
        oldRate: prev.fixedRate,
        newRate: input.fixedRate,
        changedBy: userName,
        createdAt: new Date().toISOString(),
      });
      pushAudit(store, {
        userName,
        action: 'currency.rate_change',
        entityType: 'currency',
        entityId: input.code,
        entityName: input.code,
        oldValue: { rate: prev.fixedRate, mode: prev.rateMode },
        newValue: { rate: input.fixedRate, mode: input.rateMode },
      });
    } else {
      pushAudit(store, {
        userName,
        action: 'currency.upsert',
        entityType: 'currency',
        entityId: input.code,
        entityName: input.code,
        newValue: input,
      });
    }
    return input;
  });
}

/** Default rate for transactions — separate from actual txn rate. */
export async function getDefaultRate(code: string): Promise<number | null> {
  const store = await getAdminStore();
  const row = store.currencies.find((c) => c.code === code && c.isActive);
  if (!row) return null;
  if (row.isBaseCurrency) return 1;
  if (row.rateMode === 'fixed' || row.rateMode === 'manual') return row.fixedRate;
  return row.fixedRate;
}
