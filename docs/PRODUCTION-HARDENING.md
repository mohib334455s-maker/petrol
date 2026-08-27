# Production Hardening — Database & Cutover

## Source of Truth

PostgreSQL is the production Source of Truth for business entities.

`ops-store` (Zustand / localStorage) is limited to:

- UI state
- temporary filters
- optimistic cache
- local preferences

## Schema additions (Phase 1)

- `shipments` (CMR) — unique `(company_key, cmr_number)`
- `wagons` — unique `(company_key, wagon_number)`, `unload_transaction_id`
- `stock_lots`
- `cash_accounts`
- `chart_of_accounts`
- `accounting_vouchers` / `accounting_voucher_lines`
- `audit_events`
- `purchase_orders` / `goods_receipts` / `purchase_invoices`
- Indexes on contract, party, supplier+date, warehouse+product, transaction

## Apply schema

```bash
npm run db:up
npm run db:push
```

## Migration from ops-store

1. In browser: export `localStorage['erp-ops-v2']` to JSON (or set `OPS_EXPORT_JSON`).
2. `npm run migrate:ops-export`
3. `npm run migrate:ops-verify`
4. Compare totals (contracts, parties, wagons, stock, balances).
5. Only if match: `npm run migrate:ops-apply`
6. Run integrity tests; then point UI writes at Business APIs.

## Business APIs (initial)

| Method | Path |
|--------|------|
| POST/GET/PATCH | `/api/customers` |
| POST/GET | `/api/contracts` |
| POST | `/api/parties` |
| POST/GET | `/api/wagons` |
| POST | `/api/wagons/:id/transition` |
| POST | `/api/wagons/:id/unload` |
| POST/GET | `/api/shipments` |
| POST | `/api/supplier-payments` |
| GET | `/api/accounting/ledger` |
| GET | `/api/accounting/balance-sheet` |
| GET | `/api/accounting/chart` |
| GET | `/api/audit` |

## Customer 360

Single projection layer: `src/lib/customer-360/`

| Page | Role |
|------|------|
| `/dashboard/customers` | Master list |
| `/dashboard/customers/summary` | Goods position |
| `/dashboard/customers/receivables-matrix` | Cash + goods exposure |
| `/dashboard/finance/receivables` | AR aging |

Receivable recognition (Settings): On Sales Invoice (default) | On Sale Confirmation.

## Atomic unload

`unloadWagonAtomic` runs in one DB transaction:

Wagon lock → capacity check → double-unload reject → TXN → StockLot → Movement → status → Accounting voucher → Audit.

## Tests

```bash
npm run test:txn
npm run test:purchase
npm run test:contract-finance
npm run test:accounting
npm run test:inventory-integrity
npm run test:wagon-lifecycle
npm run test:cmr
npm run test:returns
npm run test:reconciliation
npm run test:postgres-runtime
```
