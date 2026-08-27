import type { CompanyKey } from '@/lib/demo-data';
import type { ContractRecord, CustomerRecord, SupplierRecord } from '@/lib/demo-data';
import type { WagonEntity } from '@/lib/wagons';
import type { PurchaseInvoice, PurchaseOrder, CompanyPurchase } from '@/lib/purchase-flow';
import type { SaleOrder } from '@/lib/sales-flow';
import { matchesDateQuery, normalizeDateQuery } from '@/lib/date-normalize';

export type GlobalSearchHit = {
  id: string;
  kind: 'contract' | 'party' | 'wagon' | 'customer' | 'supplier' | 'invoice' | 'cmr' | 'sale' | 'po';
  title: string;
  subtitle: string;
  href: string;
};

export function runGlobalSearch(
  q: string,
  data: {
    contracts: ContractRecord[];
    parties: Array<{ id: number; number: string; contractNumber?: string; supplierName?: string }>;
    wagons: WagonEntity[];
    customers: CustomerRecord[];
    suppliers: SupplierRecord[];
    invoices: PurchaseInvoice[];
    orders: PurchaseOrder[];
    companyPurchases: CompanyPurchase[];
    sales: SaleOrder[];
    company?: CompanyKey | 'all';
  }
): GlobalSearchHit[] {
  const query = q.trim().toLowerCase();
  const isDateQuery = Boolean(normalizeDateQuery(q.trim()));
  if (query.length < 2 && !isDateQuery) return [];
  const hits: GlobalSearchHit[] = [];
  const company = data.company;

  const matchCo = (c?: CompanyKey) =>
    !company || company === 'all' || !c || c === company;

  for (const c of data.contracts) {
    if (!matchCo(c.company)) continue;
    const dateHit = matchesDateQuery(q, [
      (c as { date?: string }).date,
      (c as { startDate?: string }).startDate,
      (c as { contractDate?: string }).contractDate,
    ]);
    if (
      c.number.toLowerCase().includes(query) ||
      c.supplierName.toLowerCase().includes(query) ||
      c.product.toLowerCase().includes(query) ||
      dateHit
    ) {
      hits.push({
        id: `ct-${c.id}`,
        kind: 'contract',
        title: c.number,
        subtitle: `${c.supplierName} · ${c.product}`,
        href: `/dashboard/contracts/${c.id}`,
      });
    }
  }

  for (const p of data.parties) {
    if (p.number.toLowerCase().includes(query) || (p.contractNumber || '').toLowerCase().includes(query)) {
      hits.push({
        id: `pt-${p.id}`,
        kind: 'party',
        title: p.number,
        subtitle: p.contractNumber || p.supplierName || '',
        href: `/dashboard/parties?party=${p.id}`,
      });
    }
  }

  for (const w of data.wagons) {
    if (!matchCo(w.company)) continue;
    const docs = (w.documents || '').toLowerCase();
    const dateHit = matchesDateQuery(q, [
      w.departedAt,
      w.arrivedAt,
      w.unloadedAt,
      (w as { date?: string }).date,
    ]);
    if (
      w.wagonNumber.toLowerCase().includes(query) ||
      docs.includes(query) ||
      (w.partyNumber || '').toLowerCase().includes(query) ||
      dateHit
    ) {
      hits.push({
        id: `wg-${w.id}`,
        kind: docs.includes(query) ? 'cmr' : 'wagon',
        title: w.wagonNumber,
        subtitle: [w.partyNumber, w.contractNumber, w.documents].filter(Boolean).join(' · '),
        href: `/dashboard/wagons/${w.id}`,
      });
    }
  }

  for (const c of data.customers) {
    if (
      c.name.toLowerCase().includes(query) ||
      (c.code || '').toLowerCase().includes(query) ||
      (c.phone || '').includes(query)
    ) {
      hits.push({
        id: `cu-${c.id}`,
        kind: 'customer',
        title: c.name,
        subtitle: c.phone || c.code || '',
        href: `/dashboard/customers/${c.id}`,
      });
    }
  }

  for (const s of data.suppliers) {
    if (
      s.name.toLowerCase().includes(query) ||
      s.code.toLowerCase().includes(query) ||
      (s.phone || '').includes(query)
    ) {
      hits.push({
        id: `su-${s.id}`,
        kind: 'supplier',
        title: s.name,
        subtitle: s.code,
        href: `/dashboard/suppliers/${s.id}`,
      });
    }
  }

  for (const inv of data.invoices) {
    if (!matchCo(inv.company)) continue;
    const dateHit = matchesDateQuery(q, [
      inv.date,
      (inv as { invoiceDate?: string }).invoiceDate,
    ]);
    if (
      inv.code.toLowerCase().includes(query) ||
      inv.chainRef?.toLowerCase().includes(query) ||
      inv.poCode.toLowerCase().includes(query) ||
      dateHit
    ) {
      hits.push({
        id: `inv-${inv.id}`,
        kind: 'invoice',
        title: inv.code || inv.poCode,
        subtitle: `${inv.supplier} · ${inv.chainRef || ''}`,
        href: `/dashboard/purchases/invoices?highlight=${inv.id}`,
      });
    }
  }

  for (const o of data.orders) {
    if (!matchCo(o.company)) continue;
    const dateHit = matchesDateQuery(q, [o.date, (o as { orderDate?: string }).orderDate]);
    if (
      o.code.toLowerCase().includes(query) ||
      o.chainRef?.toLowerCase().includes(query) ||
      dateHit
    ) {
      hits.push({
        id: `po-${o.id}`,
        kind: 'po',
        title: o.code,
        subtitle: o.supplier,
        href: `/dashboard/purchases?highlight=${o.id}`,
      });
    }
  }

  for (const s of data.sales) {
    if (!matchCo(s.company)) continue;
    const dateHit = matchesDateQuery(q, [s.date, (s as { saleDate?: string }).saleDate]);
    if (
      s.code.toLowerCase().includes(query) ||
      s.chainRef?.toLowerCase().includes(query) ||
      dateHit
    ) {
      hits.push({
        id: `so-${s.id}`,
        kind: 'sale',
        title: s.code,
        subtitle: s.customerName,
        href: `/dashboard/sales?highlight=${s.id}`,
      });
    }
  }

  return hits.slice(0, 24);
}
