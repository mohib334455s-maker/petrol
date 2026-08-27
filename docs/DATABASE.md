# Turkman ERP — راهنمای جامع دیتابیس و داده

> **مقالهٔ صفر تا صد عملیاتی (چک‌لیست + Seed + نقش/ورود):** [`DATABASE-ZERO-TO-100.md`](./DATABASE-ZERO-TO-100.md)

این سند مدل دادهٔ سیستم را از صفر تا صد توضیح می‌دهد: جداول PostgreSQL در `src/db/schema.ts`، نگاشت به صفحات داشبورد، و لایهٔ دادهٔ سمت‌کلاینت (`ops-store` / localStorage) که در دمو فعال است.

---

## ۱. معماری داده

| لایه | محل | نقش |
|------|------|-----|
| **Schema (هدف نهایی)** | `src/db/schema.ts` + Drizzle ORM | مدل رسمی PostgreSQL |
| **Runtime دمو** | `src/lib/ops-store.ts` (Zustand + persist `erp-ops-v2`) | دادهٔ عملیاتی در مرورگر |
| **Auth / نقش‌ها** | API + فایل/استور نقش‌ها | کاربران، نقش، محدودیت IP |
| **تنظیمات برند** | `src/lib/brand.ts` | لوگوی آریا / ترکمن پطرولیم |

> جریان کاری واقعی کسب‌وکار روی `ops-store` اجرا می‌شود؛ schema آماده‌سازی مهاجرت به Postgres است. فیلدهای مهم در هر دو لایه هم‌معنا هستند.

کلید شرکت همیشه یکی از: `arya` | `turkmen` (هر رکورد عملیاتی به یک دفتر مهر می‌خورد).

---

## ۲. هستهٔ سازمانی

### `users` — کاربران
| فیلد | نوع | توضیح |
|------|-----|--------|
| id | serial PK | |
| email | unique | ورود |
| password | text | هش‌شده در پروداکشن |
| fullName | varchar | |
| role | varchar | `admin` / نقش سفارشی |
| isActive | boolean | |
| createdAt / updatedAt | timestamp | |

**صفحات:** تنظیمات → کاربران، ورود `/login`

### `companies` — شرکت‌ها (آریا / ترکمن)
| فیلد | توضیح |
|------|--------|
| name / nameEn | نام |
| taxId, registrationNumber | حقوقی |
| address, phone, email | تماس |
| isActive | |

**صفحات:** تنظیمات → شرکت‌ها · سوییچر هدر

### `branches` — شعب
`companyId` → `companies` · **صفحه:** تنظیمات → شعب

### `warehouses` — ذخایر / گدام / تانک
`companyId`, `branchId?`, `name`, `location`, `capacity`, `unit`, `type` (tank/warehouse/storage)

**صفحات:** ذخایر، موجودی، بارگیری/تخلیه · در کلاینت: `warehouseEntities` + فیلد `port`

### `ports` (کلاینت: `PortEntity`)
بندرهای کاربرساخته — فیلتر ذخیره فقط از همین لیست.

**صفحه:** ذخایر → بندرها `/dashboard/ports`

### `currencies` + `exchange_rates`
ارز پایه و نرخ تبدیل روز.

**صفحات:** تنظیمات ارز، صرافی، گزارش‌ها

### `products`
کد، نام، دسته (diesel/petrol/…)، واحد (تن/لیتر/…)

**صفحه:** تنظیمات → محصولات · کاتالوگ: `catalog-master` / product store

---

## ۳. طرف‌حساب‌ها

### `customers` — مشتریان
کد، نام، نوع، تماس، مالیات

**صفحات:** مشتریان، خلاصه، ماتریس طلب، دفتر مشتری

### `suppliers` — تأمین‌کنندگان
کد، نام، کشور، تماس

**صفحات:** تأمین‌کنندگان `[id]` (قرارداد + پارتی لینک‌شده)

### `representatives` — نماینده‌ها
کد، نام، منطقه، تلفن

**صفحه:** نماینده‌ها

---

## ۴. زنجیرهٔ خرید قراردادمحور

```
قرارداد (contracts)
  └─ پارتی (parties)
       └─ وارده خارجی / جنسی / تخلیه ذخیره
  └─ پرداخت قرارداد (contractPayments — کلاینت)
  └─ مفاد و ضرر (profit_loss_details)
```

### `contracts`
| فیلد مهم | معنی |
|----------|------|
| contractNumber | شماره یکتا |
| companyId, supplierId, productId | مالکیت |
| totalQuantity, pricePerUnit, totalAmount, currency | ارزش |
| numberOfWagons, location | لجستیک |
| status | `active` / `inactive` / completed / cancelled |

**قانون اپ:** قرارداد غیرفعال → در پارتی جدید و مصارف جنس دیده نمی‌شود (`isContractOpenForExpenses`).

**صفحات:** قراردادها، خلاصه خارجی، جزئیات `[id]`

### `parties`
| فیلد | معنی |
|------|------|
| partyNumber | شماره پارتی |
| contractId | لینک قرارداد |
| quantity, numberOfWagons | برنامه |
| unloadLocation | محل تخلیه |
| status | active/inactive |
| مراحل (کلاینت) | آمد / تخلیه / فروش / کسرات / ضایعات / قابل‌فروش / ترانزیت |

**صفحه:** پارتی‌ها · جزئیات پارتی

### `foreign_arrivals` — وارده خارجی
وزن اولیه/تخلیه، کمبود، واگن، لینک پارتی و قرارداد

**صفحه:** واردات → لیست وارده

### `goods_arrivals` — محموله / CMR
CMR، وزن خالص، نرخ، هزینه‌های حمل/گمرک/تخلیه/…

**صفحه:** ثبت محموله

---

## ۵. خرید و فروش عملیاتی

### خرید (کلاینت: `purchaseOrders` → `companyPurchases` → `purchaseInvoices`)
| موجودیت | معنی |
|---------|------|
| سفارش خرید | درخواست از تأمین‌کننده |
| خریداری شرکت | دریافت کالا |
| فاکتور خرید | بدهی / پرداخت |

**صفحات:** خرید، خریداری، فاکتور خرید

### `sales_orders` — فروش
مشتری، کالا، مقدار، نرخ، انبار، وضعیت  
فیلدهای فروش مجدد: `sourceCustomerId`, `sourceUnitPrice`, `customerLotId`

### `deliveries` — بارگیری / حواله خروج
لینک سفارش فروش، راننده، پلاک

### `customer_goods_lots` — لات مشتری
موجودی نزد مشتری با نرخ فروش اولیه (`qtyOriginal` / `qtyRemaining` / `unitPrice`)

### `goods_resales` — فروش مجدد
از لات مشتری A به مشتری B با نرخ جدید → سود فی واحد

**صفحات:** فروش، بل، بارگیری، برگشت، فروش مجدد

---

## ۶. موجودی و ذخیره

### `inventory`
موجودی تجمیعی: `quantity`, `reserved`, `available` بر اساس warehouse×product×company

### کلاینت `stockLots`
لات قرارداد/پارتی‌دار داخل ذخیره (منبع حقیقت موجودی عملیاتی)

### `storage_goods_moves`
ورود تخلیه / خروج بارگیری از گدام

### `storage_cash_entries`
نقد ذخیره: گرفت / داد / تاریخ ختم کرایه

### `wagon_rent_stays`
کرایه روزانه واگن در گدام (open/settled)

**صفحات:** ذخایر، `[id]`/goods، `[id]`/cash، بارگیری و تخلیه، انتقال، تانک، انبارگردانی

---

## ۷. مالی و روزنامچه

### `journal_entries` — روزنامچه
| فیلد | معنی |
|------|------|
| entryNumber / entryDate | نمبر و تاریخ |
| dateJalali / dateGregorian | دو تقویم |
| payer / receiver | دهنده / گیرنده |
| description, amount, qty, unit | آزادنویسی |
| type | receipt/payment/… |
| لینک‌ها | customerId, supplierId, exchangeHouseId, contractId, warehouseId |

**صفحه:** `/dashboard/journal` — ثبت خطی با Enter

### `expense_books` / `expense_accounts` / `expense_entries`
دفتر مصارف (شرکتی / بالای اجناس)، حساب اختصاصی (مثلاً مصارف پطرول قرارداد X)، قلم پرداخت

**صفحات:** مالی → مصارف، مصارف جنس

### `profit_loss_details`
بهای تمام‌شده قرارداد: خرید + مصارف خارجی/داخلی → فروش → مفاد/ضرر فی تن

**صفحه:** مفاد و ضرر

### بیلانس / دفتر کل / سند / صندوق / بانک
جداول حسابداری عمومی + لیست‌های CRUD در `ops-store.lists` و `crud`

**صفحات:** بیلانس، صندوق، دفتر کل، سند، بانک‌ها (کنار صرافی)

---

## ۸. صرافی

### `exchange_houses`
صراف / مشترک / خزانه (`kind`)

### `exchange_transactions`
تاریخ، نمبر حواله، دریافتی/پرداختی، ارز، نرخ، معادل

**صفحات:** صرافی، جزئیات `[id]`

---

## ۹. دفاتر طرف‌حساب

### `customer_ledger`
خرید/بارگیری/پس‌گیری/فروش‌مجدد/دریافت/پرداخت + مانده جنسی و نقدی

### `supplier_ledger`
خرید، بارگیری، پرداخت، مانده

---

## ۱۰. امنیت و لاگ

### `activity_log`
اکشن کاربر، entity، IP، User-Agent

**صفحه:** اعلان‌ها (کلاینت: `activity-store`)

### نقش‌ها (استور + `roles-config`)
- `moduleKeys` / `deniedChildren`
- `profitLoss`
- `companyNetworkOnly` + `allowedCidrs` (IP دقیق یا CIDR → `/32` برای تک‌سیستم)
- `blockMobile`

**صفحه:** تنظیمات → نقش‌ها

---

## ۱۱. نگاشت صفحه → داده (خلاصه)

| مسیر داشبورد | جداول / استور اصلی |
|--------------|---------------------|
| `/dashboard` | خلاصه مالی دمو + نرخ بازار API |
| `/dashboard/journal` | journal / lists.journal |
| `/dashboard/contracts*` | contracts, contractPayments |
| `/dashboard/parties*` | parties, stockLots |
| `/dashboard/purchases*` | purchaseOrders, companyPurchases, purchaseInvoices |
| `/dashboard/sales*` | salesOrders, deliveries, goodsResales |
| `/dashboard/customers*` | customers, customerLedger, customerGoodsLots |
| `/dashboard/suppliers*` | suppliers, contracts, parties |
| `/dashboard/warehouses*` | warehouses, stockLots, storage*, ports |
| `/dashboard/ports` | ports |
| `/dashboard/foreign-arrivals` | foreignArrivals |
| `/dashboard/goods-arrivals*` | goodsArrivals |
| `/dashboard/exchange*` | exchangeHouses, exchangeTransactions |
| `/dashboard/finance/*` | expenses*, cash, banks, ledger, entries |
| `/dashboard/profit-loss` | profitLossDetails / محاسبه زنده |
| `/dashboard/balance-sheet` | خلاصه مالی |
| `/dashboard/settings/*` | users, companies, branches, products, roles |
| `/dashboard/notifications` | activity |

---

## ۱۲. روابط کلیدی (ER خلاصه)

```
companies ─┬─ branches ─ warehouses ─ inventory / stockLots
           ├─ contracts ─┬─ parties ─ foreign_arrivals
           │             └─ profit_loss_details / expense_accounts
           ├─ sales_orders ─ deliveries / customer_goods_lots ─ goods_resales
           ├─ journal_entries
           ├─ expense_entries
           └─ exchange_transactions → exchange_houses

customers ← customer_ledger / sales_orders / customer_goods_lots
suppliers ← contracts / supplier_ledger / purchase*
users     ← createdBy روی اسناد + activity_log
```

---

## ۱۳. قواعد کسب‌وکار مهم در داده

1. **یک دفتر در هر ثبت:** رکورد همیشه `arya` یا `turkmen` — نه «هر دو».
2. **قرارداد غیرفعال:** پارتی جدید و مصارف جنس بسته است.
3. **لات مشتری:** نرخ اولیه حفظ می‌شود تا فروش مجدد سود درست بدهد.
4. **قفل IP نقش:** فقط IP/CIDRهای مجاز در نقش؛ بدون انتخاب نقش در لاگین.
5. **بندر:** از لیست ساخته‌شده؛ ذخیره‌سازی بدون بندر اجباری نیست مگر در فرم ذخیره.

---

## ۱۴. فایل‌های مرجع کد

| موضوع | مسیر |
|--------|------|
| Schema Postgres | `src/db/schema.ts` |
| استور عملیاتی | `src/lib/ops-store.ts` |
| لات ذخیره / پارتی | `src/lib/stock-lots.ts` |
| مصارف | `src/lib/expense-ledger.ts` |
| روزنامچه | `src/lib/journal.ts` |
| فروش مجدد | `src/lib/customer-resale.ts` |
| شبکه / IP | `src/lib/network-access.ts` |
| نقش‌ها | `src/lib/custom-roles-store.ts` |
| برند / لوگو | `src/lib/brand.ts`, `public/logo-*.png` |

---

## ۱۵. ماژول واگن و چرخه عملیاتی (جدید)

| موجودیت | مسیر / فایل | وضعیت‌ها |
|---------|-------------|----------|
| Contract lifecycle | `src/lib/ops-lifecycle.ts` | Draft→…→Completed + Suspended/Cancelled |
| Party lifecycle | همان | Draft→…→Completed + Delayed/Held/Cancelled |
| Wagon entity | `src/lib/wagons.ts` + `ops-store.wagons` | Planned→…→Closed + exceptions |
| Live metrics | `src/lib/contract-metrics.ts` | Allocated / Arrived / Unloaded / Stock / Sold / Remaining |
| Unload workflow | `/dashboard/wagons/unload` | Shortage auto + Stock Lot با wagonId |
| Shortage hub | `/dashboard/shortages` | O→B / B→W / O→W + threshold alert |
| Pages | `/dashboard/wagons`, `/dashboard/wagons/[id]` | فیلتر قوی + timeline + dashboard |

**قانون موجودی:** موجودی Warehouse فقط از تراکنش تخلیه/ورود ساخته می‌شود (`unloadWagon` / `receiveToWarehouse`)؛ نه با ویرایش دستی عدد کل.

---

## ۱۶. معماری سازمانی (موارد ۱۱–۳۵)

| ماژول | فایل / صفحه | نقش |
|--------|-------------|-----|
| Status مرکزی | `src/lib/status-system.ts` + `StatusBadge` | Label FA/EN، رنگ، ترتیب، final |
| P&L واقعی | `src/lib/pnl-engine.ts` → `/dashboard/profit-loss` | Realized Profit ≠ Unrealized Inventory Value |
| Sale / Delivery | `src/lib/sales-flow.ts` + `ops-store.saleOrders/saleDeliveries` | فروش=رزرو؛ بارگیری=کاهش فیزیکی |
| موجودی سه‌عددی | `qty` / `reserved` / `Available=qty−reserved` | جلوگیری از فروش دوباره |
| انتقال ذخیره | `src/lib/warehouse-transfer.ts` → `/dashboard/warehouses/transfers` | Draft→Dispatched→In Transit→Received |
| زنجیره خرید | PO → Approve → Company Purchase → Invoice | `chainRef` مشترک روی هر سه سند |
| حسابداری خودکار | `makeJournalRow` در ops-store | دکمه View Accounting Entry |
| پیوست / Audit / Approval | `src/lib/enterprise-docs.ts` | Attachment + AuditLog + ApprovalRequest |
| هشدار عملیاتی | `src/lib/smart-alerts.ts` | قرارداد نزدیک ختم، ETA، کسری، overdue… |
| جستجوی سراسری | `src/lib/global-search.ts` + Header | قرارداد، پارتی، واگن، فاکتور، CMR |
| Ops Control Center | `/dashboard/operations/control-center` | Origin→…→Delivered kanban |
| Source of Truth | Postgres (`schema.ts`) هدف نهایی؛ ops-store فعلاً runtime/cache | Company isolation اجباری |

### زنجیره خرید
1. `addPurchaseOrder` → فقط PO با `chainRef=PO-xxxx` (دیگر Invoice خودکار نمی‌سازد)
2. `setPurchaseOrderStatus(..., 'approved')`
3. `createCompanyPurchaseFromOrder` (فقط پس از Approve) → کپی فیلدها + Journal
4. `createPurchaseInvoiceFromCompanyPurchase` → بل مالی با همان Ref

### فروش و رزرو
1. `addSaleOrder` (draft)
2. `confirmSaleOrder` → `lot.reserved += qty`
3. `addSaleDelivery` → `qty -=` و `reserved -=` و سند تحویل + Journal

> نسخه نهایی نباید به localStorage وابسته باشد؛ مهاجرت داده‌های بالا به جداول Postgres مرحله بعدی است.

**قانون پارتی:** مقدار پارتی ≤ باقی‌مانده قرارداد؛ قرارداد Completed/Cancelled پارتی جدید نمی‌گیرد.

---

## ۱۷. Transaction Engine (ستون فقرات)

**اصل:** `One Business Transaction → Multiple Automatic Postings`

| لایه | مسیر |
|------|------|
| Catalog انواع | `src/lib/transactions/types.ts` |
| Engine | `src/lib/transactions/engine.ts` → `createBusinessTransaction` / `reverseBusinessTransaction` |
| Balance SoT | `src/lib/transactions/balances.ts` (Ledger = حقیقت؛ Entity = projection) |
| Schema PG | `business_transactions`, `transaction_payment_lines`, `transaction_allocations`, `document_sequences`, `stock_movements` |
| Runtime | `ops-store.businessTransactions` + sequences + supplierLedgers |
| Journal Hub | `/dashboard/journal` — Quick Actions → Engine |
| Related Drawer | `src/components/transactions/related-records-drawer.tsx` |
| Integrity | `/dashboard/system/reconciliation` |
| Tests | `npx tsx scripts/test-transaction-engine.ts` |

### شماره‌گذاری
`TXN-YYYY-######` مرکزی؛ زیرشماره‌ها: `RC-` / `PAY-` / `SALE-` / `DEL-` / `EXP-` / `TRF-` / `PO-` / `INV-` / `JR-`

### Workflow وضعیت
`Draft → Pending Approval → Posted` · اصلاح Posted فقط با `Reverse → Correct`

### اتصال ماژول‌ها
- Customer Receipt/Payment → Engine مستقیم (Journal + Customer Detail)
- Contract Payment / Supplier Payment → Engine + allocation lines
- Sale confirm / Delivery / Expense / Exchange / Wagon Unload → TXN + `transactionId` روی Journal/Ledger
- Warehouse Transfer از Journal فقط Draft TXN می‌سازد؛ موجودی مقصد تا Receive افزایش نمی‌یابد

### Migration
رکوردهای بدون `transactionId` در مهاجرت بعدی `Legacy TXN` می‌گیرند؛ حذف داده ممنوع.

---

## ۱۸. معماری نهایی Contract vs Purchase

### A) خرید قراردادی / وارداتی
`Supplier → Contract → Party → Wagon → Unload → StockLot`  
مالی: `Contract → Supplier Invoice(s) → Supplier Payment + Allocation → Ledger`  
هزینه: `Contract/Party/Wagon → Expense → Landed Cost → P&L`

- موجودی فقط از Unload
- Invoice فقط بدهی می‌سازد
- چند Invoice روی یک Contract
- پرداخت قرارداد = Wrapper همان `SUPPLIER_PAYMENT`
- تب **مالی** در Contract Detail (`ContractFinancePanel`)

### B) خرید عادی
`PO (purchaseKind=normal) → Approve → Goods Receipt (جزئی) → Invoice → Payment`

- `CompanyPurchase` = Goods Receipt (`GR-…`) + ساخت StockLot هنگام تأیید
- جلوگیری از PO تکراری روی همان Qty/Rate قرارداد باز

| فایل | نقش |
|------|-----|
| `src/lib/purchase-architecture.ts` | Finance / Allocation / Duplicate / Receipt progress |
| `src/components/contracts/contract-finance-panel.tsx` | تب مالی قرارداد |
| `scripts/test-purchase-architecture.ts` | تست‌های یکپارچگی معماری |

`npx tsx scripts/test-purchase-architecture.ts`
