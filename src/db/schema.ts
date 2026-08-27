import { pgTable, text, serial, integer, timestamp, boolean, decimal, varchar, date, jsonb, uniqueIndex, index } from 'drizzle-orm/pg-core';

// Users and Authentication
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: text('password').notNull(),
  fullName: varchar('full_name', { length: 255 }).notNull(),
  role: varchar('role', { length: 50 }).notNull().default('user'), // admin, manager, accountant, user
  isActive: boolean('is_active').notNull().default(true),
  mustChangePassword: boolean('must_change_password').notNull().default(false),
  failedLoginCount: integer('failed_login_count').notNull().default(0),
  lockedUntil: timestamp('locked_until'),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Companies (Multi-company support)
export const companies = pgTable('companies', {
  id: serial('id').primaryKey(),
  key: varchar('key', { length: 20 }).unique(), // arya | turkmen
  name: varchar('name', { length: 255 }).notNull(),
  nameEn: varchar('name_en', { length: 255 }),
  taxId: varchar('tax_id', { length: 100 }),
  registrationNumber: varchar('registration_number', { length: 100 }),
  address: text('address'),
  phone: varchar('phone', { length: 50 }),
  email: varchar('email', { length: 255 }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Branches
export const branches = pgTable('branches', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  location: varchar('location', { length: 255 }),
  phone: varchar('phone', { length: 50 }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Warehouses (Multi-warehouse)
export const warehouses = pgTable('warehouses', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  code: varchar('code', { length: 50 }),
  name: varchar('name', { length: 255 }).notNull(),
  location: varchar('location', { length: 255 }),
  capacity: decimal('capacity', { precision: 18, scale: 2 }),
  unit: varchar('unit', { length: 50 }),
  type: varchar('type', { length: 100 }), // tank, warehouse, storage, other
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Currencies
export const currencies = pgTable('currencies', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 10 }).notNull().unique(), // USD, EUR, AFN, AED, IRR
  symbol: varchar('symbol', { length: 10 }),
  name: varchar('name', { length: 100 }).notNull(),
  nameLocal: varchar('name_local', { length: 100 }),
  decimalPrecision: integer('decimal_precision').notNull().default(2),
  isBaseCurrency: boolean('is_base_currency').notNull().default(false),
  rateMode: varchar('rate_mode', { length: 20 }).notNull().default('manual'), // manual | fixed | live
  fixedRate: decimal('fixed_rate', { precision: 18, scale: 6 }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Exchange Rates
export const exchangeRates = pgTable('exchange_rates', {
  id: serial('id').primaryKey(),
  fromCurrency: varchar('from_currency', { length: 10 }).references(() => currencies.code).notNull(),
  toCurrency: varchar('to_currency', { length: 10 }).references(() => currencies.code).notNull(),
  rate: decimal('rate', { precision: 18, scale: 6 }).notNull(),
  date: date('date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Products/Items
export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 100 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  nameEn: varchar('name_en', { length: 255 }),
  category: varchar('category', { length: 100 }), // diesel, petrol, jet_fuel, oil, gas, etc.
  unit: varchar('unit', { length: 50 }).notNull(), // liter, ton, gallon, kg
  description: text('description'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Customers
export const customers = pgTable(
  'customers',
  {
    id: serial('id').primaryKey(),
    companyId: integer('company_id').references(() => companies.id).notNull(),
    code: varchar('code', { length: 100 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    nameEn: varchar('name_en', { length: 255 }),
    type: varchar('type', { length: 50 }).notNull().default('customer'),
    taxId: varchar('tax_id', { length: 100 }),
    phone: varchar('phone', { length: 50 }),
    email: varchar('email', { length: 255 }),
    address: text('address'),
    contactPerson: varchar('contact_person', { length: 255 }),
    creditLimit: decimal('credit_limit', { precision: 18, scale: 2 }),
    notes: text('notes'),
    status: varchar('status', { length: 30 }).notNull().default('active'),
    isActive: boolean('is_active').notNull().default(true),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    codeCompanyUnique: uniqueIndex('customers_code_company_uidx').on(t.companyId, t.code),
  })
);

// Suppliers
export const suppliers = pgTable(
  'suppliers',
  {
    id: serial('id').primaryKey(),
    companyId: integer('company_id').references(() => companies.id).notNull(),
    code: varchar('code', { length: 100 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    nameEn: varchar('name_en', { length: 255 }),
    country: varchar('country', { length: 100 }),
    taxId: varchar('tax_id', { length: 100 }),
    phone: varchar('phone', { length: 50 }),
    email: varchar('email', { length: 255 }),
    address: text('address'),
    contactPerson: varchar('contact_person', { length: 255 }),
    notes: text('notes'),
    status: varchar('status', { length: 30 }).notNull().default('active'),
    isActive: boolean('is_active').notNull().default(true),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    codeCompanyUnique: uniqueIndex('suppliers_code_company_uidx').on(t.companyId, t.code),
  })
);

// Representatives (نماینده‌ها)
export const representatives = pgTable('representatives', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 100 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  nameEn: varchar('name_en', { length: 255 }),
  phone: varchar('phone', { length: 50 }),
  region: varchar('region', { length: 255 }),
  address: text('address'),
  isActive: boolean('is_active').notNull().default(true),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Contracts (قراردادها)
export const contracts = pgTable('contracts', {
  id: serial('id').primaryKey(),
  contractNumber: varchar('contract_number', { length: 100 }).notNull().unique(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  supplierId: integer('supplier_id').references(() => suppliers.id).notNull(),
  productId: integer('product_id').references(() => products.id).notNull(),
  contractDate: date('contract_date').notNull(),
  location: varchar('location', { length: 255 }),
  totalQuantity: decimal('total_quantity', { precision: 18, scale: 3 }).notNull(),
  pricePerUnit: decimal('price_per_unit', { precision: 18, scale: 2 }).notNull(),
  totalAmount: decimal('total_amount', { precision: 18, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 10 }).references(() => currencies.code).notNull(),
  numberOfWagons: integer('number_of_wagons'),
  status: varchar('status', { length: 50 }).notNull().default('active'), // active, completed, cancelled
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Parties (پارتی‌ها)
export const parties = pgTable('parties', {
  id: serial('id').primaryKey(),
  partyNumber: varchar('party_number', { length: 100 }).notNull().unique(),
  contractId: integer('contract_id').references(() => contracts.id).notNull(),
  unloadLocation: varchar('unload_location', { length: 255 }),
  numberOfWagons: integer('number_of_wagons'),
  quantity: decimal('quantity', { precision: 18, scale: 3 }).notNull(),
  status: varchar('status', { length: 50 }).notNull().default('pending'),
  arrivalDate: date('arrival_date'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Foreign Arrivals (وارده‌های خارجی)
export const foreignArrivals = pgTable('foreign_arrivals', {
  id: serial('id').primaryKey(),
  arrivalNumber: varchar('arrival_number', { length: 100 }).notNull().unique(),
  partyId: integer('party_id').references(() => parties.id).notNull(),
  contractId: integer('contract_id').references(() => contracts.id).notNull(),
  productId: integer('product_id').references(() => products.id).notNull(),
  numberOfWagons: integer('number_of_wagons'),
  initialWeight: decimal('initial_weight', { precision: 18, scale: 3 }),
  unloadedWagons: integer('unloaded_wagons'),
  unloadedWeight: decimal('unloaded_weight', { precision: 18, scale: 3 }),
  shortage: decimal('shortage', { precision: 18, scale: 3 }),
  arrivalLocation: varchar('arrival_location', { length: 255 }),
  arrivalDate: date('arrival_date'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Goods Arrivals (وارده جنسی)
export const goodsArrivals = pgTable('goods_arrivals', {
  id: serial('id').primaryKey(),
  arrivalNumber: varchar('arrival_number', { length: 100 }).notNull().unique(),
  arrivalDate: date('arrival_date').notNull(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  supplierId: integer('supplier_id').references(() => suppliers.id).notNull(),
  contractId: integer('contract_id').references(() => contracts.id),
  productId: integer('product_id').references(() => products.id).notNull(),
  warehouseId: integer('warehouse_id').references(() => warehouses.id).notNull(),
  arrivalLocation: varchar('arrival_location', { length: 255 }),
  wagonNumber: varchar('wagon_number', { length: 100 }),
  cmrNumber: varchar('cmr_number', { length: 100 }),
  cmrWeight: decimal('cmr_weight', { precision: 18, scale: 3 }),
  netWeight: decimal('net_weight', { precision: 18, scale: 3 }).notNull(),
  weightDifference: decimal('weight_difference', { precision: 18, scale: 3 }),
  pricePerUnit: decimal('price_per_unit', { precision: 18, scale: 2 }).notNull(),
  totalPrice: decimal('total_price', { precision: 18, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 10 }).references(() => currencies.code).notNull(),
  // Expenses
  transportCost: decimal('transport_cost', { precision: 18, scale: 2 }),
  customsCost: decimal('customs_cost', { precision: 18, scale: 2 }),
  serviceCost: decimal('service_cost', { precision: 18, scale: 2 }),
  unloadingCost: decimal('unloading_cost', { precision: 18, scale: 2 }),
  transferCost: decimal('transfer_cost', { precision: 18, scale: 2 }),
  commissionCost: decimal('commission_cost', { precision: 18, scale: 2 }),
  storageCost: decimal('storage_cost', { precision: 18, scale: 2 }),
  weighingCost: decimal('weighing_cost', { precision: 18, scale: 2 }),
  extractionCost: decimal('extraction_cost', { precision: 18, scale: 2 }),
  miscCost: decimal('misc_cost', { precision: 18, scale: 2 }),
  totalExpenses: decimal('total_expenses', { precision: 18, scale: 2 }),
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Sales Orders
export const salesOrders = pgTable('sales_orders', {
  id: serial('id').primaryKey(),
  orderNumber: varchar('order_number', { length: 100 }).notNull().unique(),
  orderDate: date('order_date').notNull(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  customerId: integer('customer_id').references(() => customers.id).notNull(),
  productId: integer('product_id').references(() => products.id).notNull(),
  quantity: decimal('quantity', { precision: 18, scale: 3 }).notNull(),
  pricePerUnit: decimal('price_per_unit', { precision: 18, scale: 2 }).notNull(),
  totalAmount: decimal('total_amount', { precision: 18, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 10 }).references(() => currencies.code).notNull(),
  warehouseId: integer('warehouse_id').references(() => warehouses.id),
  deliveryDate: date('delivery_date'),
  status: varchar('status', { length: 50 }).notNull().default('pending'), // pending, delivered, cancelled
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  // Resale from another customer's remaining goods
  sourceCustomerId: integer('source_customer_id').references(() => customers.id),
  sourceUnitPrice: decimal('source_unit_price', { precision: 18, scale: 2 }),
  customerLotId: integer('customer_lot_id'),
});

// Deliveries (بارگیری)
export const deliveries = pgTable('deliveries', {
  id: serial('id').primaryKey(),
  deliveryNumber: varchar('delivery_number', { length: 100 }).notNull().unique(),
  deliveryDate: date('delivery_date').notNull(),
  salesOrderId: integer('sales_order_id').references(() => salesOrders.id),
  customerId: integer('customer_id').references(() => customers.id).notNull(),
  productId: integer('product_id').references(() => products.id).notNull(),
  warehouseId: integer('warehouse_id').references(() => warehouses.id).notNull(),
  quantity: decimal('quantity', { precision: 18, scale: 3 }).notNull(),
  driverName: varchar('driver_name', { length: 255 }),
  vehiclePlate: varchar('vehicle_plate', { length: 100 }),
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Inventory (موجودی انبار)
export const inventory = pgTable('inventory', {
  id: serial('id').primaryKey(),
  warehouseId: integer('warehouse_id').references(() => warehouses.id).notNull(),
  productId: integer('product_id').references(() => products.id).notNull(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  quantity: decimal('quantity', { precision: 18, scale: 3 }).notNull().default('0'),
  reservedQuantity: decimal('reserved_quantity', { precision: 18, scale: 3 }).notNull().default('0'),
  availableQuantity: decimal('available_quantity', { precision: 18, scale: 3 }).notNull().default('0'),
  lastUpdated: timestamp('last_updated').defaultNow().notNull(),
});

// Journal Entries (روزنامچه)
export const journalEntries = pgTable('journal_entries', {
  id: serial('id').primaryKey(),
  entryNumber: varchar('entry_number', { length: 100 }).notNull().unique(),
  entryDate: date('entry_date').notNull(),
  dateJalali: varchar('date_jalali', { length: 32 }),
  dateGregorian: varchar('date_gregorian', { length: 32 }),
  weekday: varchar('weekday', { length: 32 }),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  payer: varchar('payer', { length: 255 }),
  receiver: varchar('receiver', { length: 255 }),
  description: text('description').notNull(),
  amount: decimal('amount', { precision: 18, scale: 2 }).notNull().default('0'),
  qty: decimal('qty', { precision: 18, scale: 3 }),
  unit: varchar('unit', { length: 30 }),
  currency: varchar('currency', { length: 10 }).references(() => currencies.code).notNull(),
  type: varchar('type', { length: 50 }).notNull(),
  balance: decimal('balance', { precision: 18, scale: 2 }),
  customerId: integer('customer_id').references(() => customers.id),
  supplierId: integer('supplier_id').references(() => suppliers.id),
  exchangeHouseId: integer('exchange_house_id'),
  contractId: integer('contract_id').references(() => contracts.id),
  warehouseId: integer('warehouse_id').references(() => warehouses.id),
  markH: boolean('mark_h').notNull().default(false),
  markA: boolean('mark_a').notNull().default(false),
  markN: boolean('mark_n').notNull().default(false),
  markC: boolean('mark_c').notNull().default(false),
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Exchange Houses (صرافی‌ها)
export const exchangeHouses = pgTable('exchange_houses', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 100 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 50 }),
  whatsapp: varchar('whatsapp', { length: 50 }),
  contactPerson: varchar('contact_person', { length: 255 }),
  address: text('address'),
  // exchanger | joint | treasury — طلب و باقیات فقط روی exchanger جدا گزارش می‌شود
  kind: varchar('kind', { length: 30 }).notNull().default('exchanger'),
  location: varchar('location', { length: 255 }),
  isActive: boolean('is_active').notNull().default(true),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Exchange Transactions (معاملات ارزی)
export const exchangeTransactions = pgTable('exchange_transactions', {
  id: serial('id').primaryKey(),
  transactionNumber: varchar('transaction_number', { length: 100 }).notNull().unique(),
  transactionDate: date('transaction_date').notNull(),
  exchangeHouseId: integer('exchange_house_id').references(() => exchangeHouses.id).notNull(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  transferNumber: varchar('transfer_number', { length: 100 }),
  description: text('description'),
  counterparty: varchar('counterparty', { length: 255 }),
  received: decimal('received', { precision: 18, scale: 2 }),
  paid: decimal('paid', { precision: 18, scale: 2 }),
  currency: varchar('currency', { length: 10 }).references(() => currencies.code).notNull(),
  balance: decimal('balance', { precision: 18, scale: 2 }),
  equivalentAED: decimal('equivalent_aed', { precision: 18, scale: 2 }),
  exchangeRate: decimal('exchange_rate', { precision: 18, scale: 6 }),
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Customer Ledger (حساب مشتری)
export const customerLedger = pgTable('customer_ledger', {
  id: serial('id').primaryKey(),
  transactionDate: date('transaction_date').notNull(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  customerId: integer('customer_id').references(() => customers.id).notNull(),
  counterparty: varchar('counterparty', { length: 255 }),
  description: text('description'),
  productId: integer('product_id').references(() => products.id),
  quantity: decimal('quantity', { precision: 18, scale: 3 }),
  pricePerUnit: decimal('price_per_unit', { precision: 18, scale: 2 }),
  totalAmount: decimal('total_amount', { precision: 18, scale: 2 }),
  deliveryQuantity: decimal('delivery_quantity', { precision: 18, scale: 3 }),
  goodsBalance: decimal('goods_balance', { precision: 18, scale: 3 }),
  cashBalance: decimal('cash_balance', { precision: 18, scale: 2 }),
  warehouseId: integer('warehouse_id').references(() => warehouses.id),
  // purchase | loading | takeback | resale | receipt | payment
  txnType: varchar('txn_type', { length: 50 }).notNull().default('purchase'),
  relatedCustomerId: integer('related_customer_id').references(() => customers.id),
  sourceUnitPrice: decimal('source_unit_price', { precision: 18, scale: 2 }),
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Supplier Ledger (حساب تأمین‌کننده)
export const supplierLedger = pgTable('supplier_ledger', {
  id: serial('id').primaryKey(),
  transactionDate: date('transaction_date').notNull(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  supplierId: integer('supplier_id').references(() => suppliers.id).notNull(),
  counterparty: varchar('counterparty', { length: 255 }),
  description: text('description'),
  contractNumber: varchar('contract_number', { length: 100 }),
  productId: integer('product_id').references(() => products.id),
  location: varchar('location', { length: 255 }),
  purchaseQuantity: decimal('purchase_quantity', { precision: 18, scale: 3 }),
  purchasePrice: decimal('purchase_price', { precision: 18, scale: 2 }),
  loadingQuantity: decimal('loading_quantity', { precision: 18, scale: 3 }),
  goodsBalance: decimal('goods_balance', { precision: 18, scale: 3 }),
  amount: decimal('amount', { precision: 18, scale: 2 }),
  payment: decimal('payment', { precision: 18, scale: 2 }),
  cashBalance: decimal('cash_balance', { precision: 18, scale: 2 }),
  driverName: varchar('driver_name', { length: 255 }),
  vehiclePlate: varchar('vehicle_plate', { length: 100 }),
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Profit/Loss Details (جزئیات مفاد و ضرر)
export const profitLossDetails = pgTable('profit_loss_details', {
  id: serial('id').primaryKey(),
  contractId: integer('contract_id').references(() => contracts.id).notNull(),
  productId: integer('product_id').references(() => products.id).notNull(),
  productName: varchar('product_name', { length: 255 }).notNull(),
  // Purchase
  purchaseQuantity: decimal('purchase_quantity', { precision: 18, scale: 3 }).notNull(),
  purchaseAmount: decimal('purchase_amount', { precision: 18, scale: 2 }).notNull(),
  avgPurchasePrice: decimal('avg_purchase_price', { precision: 18, scale: 2 }),
  totalCostPrice: decimal('total_cost_price', { precision: 18, scale: 2 }),
  // Foreign Expenses
  foreignTransportCost: decimal('foreign_transport_cost', { precision: 18, scale: 2 }),
  bankCommission: decimal('bank_commission', { precision: 18, scale: 2 }),
  railwayCost: decimal('railway_cost', { precision: 18, scale: 2 }),
  truckCost: decimal('truck_cost', { precision: 18, scale: 2 }),
  storageCostForeign: decimal('storage_cost_foreign', { precision: 18, scale: 2 }),
  foreignCustoms: decimal('foreign_customs', { precision: 18, scale: 2 }),
  loadingCost: decimal('loading_cost', { precision: 18, scale: 2 }),
  penaltyCost: decimal('penalty_cost', { precision: 18, scale: 2 }),
  otherForeignCosts: decimal('other_foreign_costs', { precision: 18, scale: 2 }),
  // Domestic Expenses
  domesticCustoms: decimal('domestic_customs', { precision: 18, scale: 2 }),
  telexCost: decimal('telex_cost', { precision: 18, scale: 2 }),
  landCost: decimal('land_cost', { precision: 18, scale: 2 }),
  domesticRailway: decimal('domestic_railway', { precision: 18, scale: 2 }),
  petroleumServices: decimal('petroleum_services', { precision: 18, scale: 2 }),
  laboratoryCost: decimal('laboratory_cost', { precision: 18, scale: 2 }),
  delayPenalty: decimal('delay_penalty', { precision: 18, scale: 2 }),
  portServices: decimal('port_services', { precision: 18, scale: 2 }),
  domesticTransport: decimal('domestic_transport', { precision: 18, scale: 2 }),
  domesticStorage: decimal('domestic_storage', { precision: 18, scale: 2 }),
  commissionPerLiter: decimal('commission_per_liter', { precision: 18, scale: 2 }),
  weighingFee: decimal('weighing_fee', { precision: 18, scale: 2 }),
  wagonToStorageTransfer: decimal('wagon_to_storage_transfer', { precision: 18, scale: 2 }),
  oilConsumption: decimal('oil_consumption', { precision: 18, scale: 2 }),
  miscExpenses: decimal('misc_expenses', { precision: 18, scale: 2 }),
  contractExpenses: decimal('contract_expenses', { precision: 18, scale: 2 }),
  officeExpenses: decimal('office_expenses', { precision: 18, scale: 2 }),
  // Totals
  totalExpenses: decimal('total_expenses', { precision: 18, scale: 2 }),
  avgCostPerTon: decimal('avg_cost_per_ton', { precision: 18, scale: 2 }),
  // Sales
  salesQuantity: decimal('sales_quantity', { precision: 18, scale: 3 }),
  salesAmount: decimal('sales_amount', { precision: 18, scale: 2 }),
  avgSalesPrice: decimal('avg_sales_price', { precision: 18, scale: 2 }),
  // Profit/Loss
  profitLossPerTon: decimal('profit_loss_per_ton', { precision: 18, scale: 2 }),
  totalProfitLoss: decimal('total_profit_loss', { precision: 18, scale: 2 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Customer goods lots — oil/goods sitting with a customer at the original sale rate.
// Example: 100 t sold to حاجی احمد @ $1300; later 25 t can be taken back and resold.
export const customerGoodsLots = pgTable('customer_goods_lots', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  customerId: integer('customer_id').references(() => customers.id).notNull(),
  productId: integer('product_id').references(() => products.id).notNull(),
  salesOrderId: integer('sales_order_id').references(() => salesOrders.id),
  qtyOriginal: decimal('qty_original', { precision: 18, scale: 3 }).notNull(),
  qtyRemaining: decimal('qty_remaining', { precision: 18, scale: 3 }).notNull(),
  unit: varchar('unit', { length: 50 }).notNull().default('تن'),
  unitPrice: decimal('unit_price', { precision: 18, scale: 2 }).notNull(),
  soldAt: date('sold_at').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Resale of customer-held goods to another customer at a new rate.
export const goodsResales = pgTable('goods_resales', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  sourceLotId: integer('source_lot_id').references(() => customerGoodsLots.id).notNull(),
  sourceCustomerId: integer('source_customer_id').references(() => customers.id).notNull(),
  targetCustomerId: integer('target_customer_id').references(() => customers.id).notNull(),
  productId: integer('product_id').references(() => products.id).notNull(),
  quantity: decimal('quantity', { precision: 18, scale: 3 }).notNull(),
  sourceUnitPrice: decimal('source_unit_price', { precision: 18, scale: 2 }).notNull(),
  resaleUnitPrice: decimal('resale_unit_price', { precision: 18, scale: 2 }).notNull(),
  profitPerUnit: decimal('profit_per_unit', { precision: 18, scale: 2 }).notNull(),
  totalProfit: decimal('total_profit', { precision: 18, scale: 2 }).notNull(),
  resaleDate: date('resale_date').notNull(),
  details: text('details'),
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Expense books — top-level مصارف summary (کمیشن بانکی، متفرقه، بالای اجناس، ...)
export const expenseBooks = pgTable('expense_books', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 50 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  nameEn: varchar('name_en', { length: 255 }),
  kind: varchar('kind', { length: 30 }).notNull(), // company | goods
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

// Goods expense accounts — e.g. مصارف پطرول 92 قرارداد B-035103
export const expenseAccounts = pgTable('expense_accounts', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  bookCode: varchar('book_code', { length: 50 }).notNull().default('goods'),
  code: varchar('code', { length: 100 }),
  name: varchar('name', { length: 255 }).notNull(),
  category: varchar('category', { length: 255 }),
  productId: integer('product_id').references(() => products.id),
  contractId: integer('contract_id').references(() => contracts.id),
  partyId: integer('party_id').references(() => parties.id),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Expense payment lines — each clickable total (e.g. ترانسپورت داخلی $20,000) drills into these.
export const expenseEntries = pgTable('expense_entries', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  bookCode: varchar('book_code', { length: 50 }).notNull(),
  accountId: integer('account_id').references(() => expenseAccounts.id),
  entryDate: date('entry_date').notNull(),
  counterparty: varchar('counterparty', { length: 255 }),
  details: text('details'),
  productType: varchar('product_type', { length: 100 }),
  productName: varchar('product_name', { length: 255 }),
  litersPerBottle: decimal('liters_per_bottle', { precision: 18, scale: 3 }),
  bottlesPerCarton: decimal('bottles_per_carton', { precision: 18, scale: 3 }),
  partyLabel: varchar('party_label', { length: 255 }),
  partyId: integer('party_id').references(() => parties.id),
  contractId: integer('contract_id').references(() => contracts.id),
  expenseType: varchar('expense_type', { length: 100 }).notNull(),
  taken: decimal('taken', { precision: 18, scale: 2 }).notNull().default('0'),
  given: decimal('given', { precision: 18, scale: 2 }).notNull().default('0'),
  location: varchar('location', { length: 255 }),
  status: varchar('status', { length: 50 }).notNull().default('ok'),
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Storage goods movements — unload into / load out of a depot
export const storageGoodsMoves = pgTable('storage_goods_moves', {
  id: serial('id').primaryKey(),
  warehouseId: integer('warehouse_id').references(() => warehouses.id).notNull(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  moveDate: date('move_date').notNull(),
  kind: varchar('kind', { length: 20 }).notNull(), // unload | load
  counterparty: varchar('counterparty', { length: 255 }),
  details: text('details'),
  productName: varchar('product_name', { length: 255 }).notNull(),
  productCode: varchar('product_code', { length: 100 }),
  quantity: decimal('quantity', { precision: 18, scale: 3 }).notNull(),
  unit: varchar('unit', { length: 50 }).notNull().default('تن'),
  partyLabel: varchar('party_label', { length: 255 }),
  partyId: integer('party_id').references(() => parties.id),
  contractId: integer('contract_id').references(() => contracts.id),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Storage cash ledger — گرفت / داد / تاریخ ختم کرایه
export const storageCashEntries = pgTable('storage_cash_entries', {
  id: serial('id').primaryKey(),
  warehouseId: integer('warehouse_id').references(() => warehouses.id).notNull(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  entryDate: date('entry_date').notNull(),
  rentEndDate: date('rent_end_date'),
  counterparty: varchar('counterparty', { length: 255 }),
  details: text('details'),
  taken: decimal('taken', { precision: 18, scale: 2 }).notNull().default('0'),
  given: decimal('given', { precision: 18, scale: 2 }).notNull().default('0'),
  location: varchar('location', { length: 255 }),
  productType: varchar('product_type', { length: 255 }),
  notes: text('notes'),
  wagonStayId: integer('wagon_stay_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Wagon daily rent while sitting at a storage
export const wagonRentStays = pgTable('wagon_rent_stays', {
  id: serial('id').primaryKey(),
  warehouseId: integer('warehouse_id').references(() => warehouses.id).notNull(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  startDate: date('start_date').notNull(),
  rentEndDate: date('rent_end_date'),
  wagons: integer('wagons').notNull().default(0),
  dailyRatePerWagon: decimal('daily_rate_per_wagon', { precision: 18, scale: 2 }).notNull().default('0'),
  dailyRatePerTon: decimal('daily_rate_per_ton', { precision: 18, scale: 4 }).notNull().default('0'),
  freeDays: integer('free_days').notNull().default(0),
  quantity: decimal('quantity', { precision: 18, scale: 3 }).notNull().default('0'),
  unit: varchar('unit', { length: 50 }).notNull().default('تن'),
  productType: varchar('product_type', { length: 255 }),
  partyLabel: varchar('party_label', { length: 255 }),
  partyId: integer('party_id').references(() => parties.id),
  location: varchar('location', { length: 255 }),
  notes: text('notes'),
  status: varchar('status', { length: 20 }).notNull().default('open'), // open | settled
  settledEntryId: integer('settled_entry_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Activity Log
export const activityLog = pgTable('activity_log', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  action: varchar('action', { length: 255 }).notNull(),
  entity: varchar('entity', { length: 100 }).notNull(),
  entityId: integer('entity_id'),
  description: text('description'),
  ipAddress: varchar('ip_address', { length: 50 }),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ─── Business Transaction Engine (SoT for all postings) ─────────────────────

export const businessTransactions = pgTable('business_transactions', {
  id: serial('id').primaryKey(),
  transactionNumber: varchar('transaction_number', { length: 40 }).notNull().unique(),
  companyId: integer('company_id').references(() => companies.id).notNull(),
  companyKey: varchar('company_key', { length: 20 }).notNull(), // arya | turkmen
  transactionType: varchar('transaction_type', { length: 60 }).notNull(),
  transactionDate: date('transaction_date').notNull(),
  status: varchar('status', { length: 30 }).notNull().default('draft'), // draft | pending_approval | posted | reversed | voided
  description: text('description'),
  currency: varchar('currency', { length: 10 }).notNull().default('USD'),
  amount: decimal('amount', { precision: 18, scale: 2 }).notNull().default('0'),
  settlementCurrency: varchar('settlement_currency', { length: 10 }),
  settlementAmount: decimal('settlement_amount', { precision: 18, scale: 2 }),
  exchangeRate: decimal('exchange_rate', { precision: 18, scale: 8 }),
  baseCurrencyAmount: decimal('base_currency_amount', { precision: 18, scale: 2 }),
  exchangeGainLoss: decimal('exchange_gain_loss', { precision: 18, scale: 2 }),
  customerId: integer('customer_id').references(() => customers.id),
  supplierId: integer('supplier_id').references(() => suppliers.id),
  contractId: integer('contract_id').references(() => contracts.id),
  partyId: integer('party_id').references(() => parties.id),
  warehouseId: integer('warehouse_id').references(() => warehouses.id),
  exchangeHouseId: integer('exchange_house_id').references(() => exchangeHouses.id),
  saleOrderId: integer('sale_order_id'),
  sourceModule: varchar('source_module', { length: 60 }),
  sourceEntityType: varchar('source_entity_type', { length: 60 }),
  sourceEntityId: integer('source_entity_id'),
  idempotencyKey: varchar('idempotency_key', { length: 120 }).unique(),
  reversedTransactionId: integer('reversed_transaction_id'),
  createdBy: integer('created_by').references(() => users.id),
  approvedBy: integer('approved_by').references(() => users.id),
  postedAt: timestamp('posted_at'),
  payload: jsonb('payload'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const transactionPaymentLines = pgTable('transaction_payment_lines', {
  id: serial('id').primaryKey(),
  transactionId: integer('transaction_id').references(() => businessTransactions.id).notNull(),
  method: varchar('method', { length: 40 }).notNull(), // cash | bank | exchange
  accountLabel: varchar('account_label', { length: 255 }),
  accountId: integer('account_id'),
  currency: varchar('currency', { length: 10 }).notNull().default('USD'),
  amount: decimal('amount', { precision: 18, scale: 2 }).notNull(),
  exchangeRate: decimal('exchange_rate', { precision: 18, scale: 8 }),
  baseAmount: decimal('base_amount', { precision: 18, scale: 2 }),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const transactionAllocations = pgTable('transaction_allocations', {
  id: serial('id').primaryKey(),
  transactionId: integer('transaction_id').references(() => businessTransactions.id).notNull(),
  contractId: integer('contract_id').references(() => contracts.id),
  contractNumber: varchar('contract_number', { length: 100 }),
  invoiceId: integer('invoice_id'),
  invoiceNumber: varchar('invoice_number', { length: 100 }),
  partyId: integer('party_id').references(() => parties.id),
  amount: decimal('amount', { precision: 18, scale: 2 }).notNull(),
  isOnAccount: boolean('is_on_account').notNull().default(false),
  /** contract | invoice | on_account | advance */
  allocationKind: varchar('allocation_kind', { length: 30 }).default('contract'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const documentSequences = pgTable('document_sequences', {
  id: serial('id').primaryKey(),
  companyKey: varchar('company_key', { length: 20 }).notNull(),
  prefix: varchar('prefix', { length: 20 }).notNull(), // TXN, JR, RC, PAY, SALE, DEL, EXP, TRF, PO, INV
  year: integer('year').notNull(),
  lastValue: integer('last_value').notNull().default(0),
});

export const stockMovements = pgTable('stock_movements', {
  id: serial('id').primaryKey(),
  transactionId: integer('transaction_id').references(() => businessTransactions.id),
  companyKey: varchar('company_key', { length: 20 }).notNull(),
  movementType: varchar('movement_type', { length: 40 }).notNull(), // in | out | reserve | unreserve | transfer | adjust
  warehouseId: integer('warehouse_id').references(() => warehouses.id),
  stockLotId: integer('stock_lot_id'),
  productCode: varchar('product_code', { length: 100 }),
  productName: varchar('product_name', { length: 255 }),
  qty: decimal('qty', { precision: 18, scale: 3 }).notNull(),
  unit: varchar('unit', { length: 30 }),
  direction: varchar('direction', { length: 10 }).notNull(), // in | out
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ─── Production hardening: Wagons, Shipments, Stock Lots, Accounting ─────────

export const shipments = pgTable(
  'shipments',
  {
    id: serial('id').primaryKey(),
    cmrNumber: varchar('cmr_number', { length: 100 }).notNull(),
    companyId: integer('company_id').references(() => companies.id).notNull(),
    companyKey: varchar('company_key', { length: 20 }).notNull(),
    contractId: integer('contract_id').references(() => contracts.id).notNull(),
    partyId: integer('party_id').references(() => parties.id),
    supplierId: integer('supplier_id').references(() => suppliers.id).notNull(),
    productId: integer('product_id').references(() => products.id),
    productCode: varchar('product_code', { length: 100 }),
    origin: varchar('origin', { length: 255 }),
    border: varchar('border', { length: 255 }),
    shipmentDate: date('shipment_date'),
    expectedArrival: date('expected_arrival'),
    arrivalDate: date('arrival_date'),
    status: varchar('status', { length: 50 }).notNull().default('planned'),
    documents: text('documents'),
    notes: text('notes'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    cmrCompanyUnique: uniqueIndex('shipments_cmr_company_uidx').on(t.companyKey, t.cmrNumber),
    contractIdx: index('shipments_contract_idx').on(t.contractId),
    partyIdx: index('shipments_party_idx').on(t.partyId),
  })
);

export const wagons = pgTable(
  'wagons',
  {
    id: serial('id').primaryKey(),
    wagonNumber: varchar('wagon_number', { length: 100 }).notNull(),
    companyKey: varchar('company_key', { length: 20 }).notNull(),
    companyId: integer('company_id').references(() => companies.id),
    contractId: integer('contract_id').references(() => contracts.id).notNull(),
    partyId: integer('party_id').references(() => parties.id),
    shipmentId: integer('shipment_id').references(() => shipments.id),
    supplierId: integer('supplier_id').references(() => suppliers.id),
    productCode: varchar('product_code', { length: 100 }),
    productName: varchar('product_name', { length: 255 }),
    unit: varchar('unit', { length: 30 }).default('تن'),
    status: varchar('status', { length: 40 }).notNull().default('planned'),
    originCountry: varchar('origin_country', { length: 100 }),
    originStation: varchar('origin_station', { length: 255 }),
    border: varchar('border', { length: 255 }),
    currentLocation: varchar('current_location', { length: 255 }),
    originWeight: decimal('origin_weight', { precision: 18, scale: 3 }).default('0'),
    borderWeight: decimal('border_weight', { precision: 18, scale: 3 }).default('0'),
    unloadedWeight: decimal('unloaded_weight', { precision: 18, scale: 3 }).default('0'),
    wasteWeight: decimal('waste_weight', { precision: 18, scale: 3 }).default('0'),
    warehouseId: integer('warehouse_id').references(() => warehouses.id),
    loadedAt: date('loaded_at'),
    departedAt: date('departed_at'),
    eta: date('eta'),
    arrivedAt: date('arrived_at'),
    unloadedAt: date('unloaded_at'),
    unloadTransactionId: integer('unload_transaction_id').references(() => businessTransactions.id),
    timeline: jsonb('timeline').$type<Array<{ at: string; status: string; note?: string }>>().default([]),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    wagonNumberUnique: uniqueIndex('wagons_number_company_uidx').on(t.companyKey, t.wagonNumber),
    statusIdx: index('wagons_status_idx').on(t.status),
    contractIdx: index('wagons_contract_idx').on(t.contractId),
    partyIdx: index('wagons_party_idx').on(t.partyId),
  })
);

export const stockLots = pgTable(
  'stock_lots',
  {
    id: serial('id').primaryKey(),
    companyKey: varchar('company_key', { length: 20 }).notNull(),
    warehouseId: integer('warehouse_id').references(() => warehouses.id).notNull(),
    productCode: varchar('product_code', { length: 100 }).notNull(),
    productName: varchar('product_name', { length: 255 }).notNull(),
    unit: varchar('unit', { length: 30 }).notNull().default('تن'),
    qty: decimal('qty', { precision: 18, scale: 3 }).notNull().default('0'),
    qtyOriginal: decimal('qty_original', { precision: 18, scale: 3 }).notNull().default('0'),
    soldQty: decimal('sold_qty', { precision: 18, scale: 3 }).notNull().default('0'),
    reserved: decimal('reserved', { precision: 18, scale: 3 }).notNull().default('0'),
    unitPrice: decimal('unit_price', { precision: 18, scale: 4 }).default('0'),
    landedCostPerUnit: decimal('landed_cost_per_unit', { precision: 18, scale: 4 }),
    contractId: integer('contract_id').references(() => contracts.id),
    partyId: integer('party_id').references(() => parties.id),
    wagonId: integer('wagon_id').references(() => wagons.id),
    shipmentId: integer('shipment_id').references(() => shipments.id),
    supplierId: integer('supplier_id').references(() => suppliers.id),
    sourceTransactionId: integer('source_transaction_id').references(() => businessTransactions.id),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    receivedDate: date('received_date'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    whProductIdx: index('stock_lots_wh_product_idx').on(t.warehouseId, t.productCode),
    contractIdx: index('stock_lots_contract_idx').on(t.contractId),
  })
);

export const cashAccounts = pgTable(
  'cash_accounts',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    nameEn: varchar('name_en', { length: 255 }),
    companyKey: varchar('company_key', { length: 20 }).notNull(),
    companyId: integer('company_id').references(() => companies.id),
    accountType: varchar('account_type', { length: 20 }).notNull().default('cash'), // cash | bank
    currency: varchar('currency', { length: 10 }).notNull().default('USD'),
    balance: decimal('balance', { precision: 18, scale: 2 }).notNull().default('0'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    codeCompanyUnique: uniqueIndex('cash_accounts_code_company_uidx').on(t.companyKey, t.code),
  })
);

export const chartOfAccounts = pgTable(
  'chart_of_accounts',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 40 }).notNull().unique(),
    name: varchar('name', { length: 255 }).notNull(),
    nameEn: varchar('name_en', { length: 255 }),
    type: varchar('type', { length: 30 }).notNull(), // asset | liability | equity | revenue | expense
    parentCode: varchar('parent_code', { length: 40 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  }
);

export const accountingVouchers = pgTable(
  'accounting_vouchers',
  {
    id: serial('id').primaryKey(),
    voucherNumber: varchar('voucher_number', { length: 40 }).notNull().unique(),
    companyKey: varchar('company_key', { length: 20 }).notNull(),
    companyId: integer('company_id').references(() => companies.id),
    voucherDate: date('voucher_date').notNull(),
    transactionId: integer('transaction_id').references(() => businessTransactions.id),
    transactionNumber: varchar('transaction_number', { length: 40 }),
    voucherType: varchar('voucher_type', { length: 40 }).notNull().default('auto'), // auto | general_journal
    description: text('description'),
    currency: varchar('currency', { length: 10 }).notNull().default('USD'),
    totalDebit: decimal('total_debit', { precision: 18, scale: 2 }).notNull().default('0'),
    totalCredit: decimal('total_credit', { precision: 18, scale: 2 }).notNull().default('0'),
    status: varchar('status', { length: 20 }).notNull().default('posted'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    txnIdx: index('accounting_vouchers_txn_idx').on(t.transactionId),
    dateIdx: index('accounting_vouchers_date_idx').on(t.companyKey, t.voucherDate),
  })
);

export const accountingVoucherLines = pgTable(
  'accounting_voucher_lines',
  {
    id: serial('id').primaryKey(),
    voucherId: integer('voucher_id').references(() => accountingVouchers.id).notNull(),
    accountCode: varchar('account_code', { length: 40 }).notNull(),
    accountName: varchar('account_name', { length: 255 }),
    debit: decimal('debit', { precision: 18, scale: 2 }).notNull().default('0'),
    credit: decimal('credit', { precision: 18, scale: 2 }).notNull().default('0'),
    currency: varchar('currency', { length: 10 }).notNull().default('USD'),
    memo: text('memo'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    voucherIdx: index('accounting_voucher_lines_voucher_idx').on(t.voucherId),
    accountIdx: index('accounting_voucher_lines_account_idx').on(t.accountCode),
  })
);

export const auditEvents = pgTable(
  'audit_events',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id),
    userName: varchar('user_name', { length: 255 }),
    action: varchar('action', { length: 80 }).notNull(),
    entityType: varchar('entity_type', { length: 80 }).notNull(),
    entityId: integer('entity_id'),
    entityName: varchar('entity_name', { length: 255 }),
    oldValue: jsonb('old_value'),
    newValue: jsonb('new_value'),
    transactionId: integer('transaction_id').references(() => businessTransactions.id),
    reason: text('reason'),
    ipAddress: varchar('ip_address', { length: 50 }),
    userAgent: text('user_agent'),
    companyKey: varchar('company_key', { length: 20 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    entityIdx: index('audit_events_entity_idx').on(t.entityType, t.entityId),
    txnIdx: index('audit_events_txn_idx').on(t.transactionId),
    createdIdx: index('audit_events_created_idx').on(t.createdAt),
  })
);

export const purchaseOrdersDb = pgTable(
  'purchase_orders',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 100 }).notNull().unique(),
    chainRef: varchar('chain_ref', { length: 100 }),
    purchaseKind: varchar('purchase_kind', { length: 40 }).notNull().default('normal'),
    companyKey: varchar('company_key', { length: 20 }).notNull(),
    companyId: integer('company_id').references(() => companies.id),
    supplierId: integer('supplier_id').references(() => suppliers.id).notNull(),
    productCode: varchar('product_code', { length: 100 }).notNull(),
    productName: varchar('product_name', { length: 255 }),
    qty: decimal('qty', { precision: 18, scale: 3 }).notNull(),
    unit: varchar('unit', { length: 30 }).notNull(),
    unitPrice: decimal('unit_price', { precision: 18, scale: 4 }).notNull(),
    amount: decimal('amount', { precision: 18, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 10 }).notNull().default('USD'),
    orderDate: date('order_date').notNull(),
    expectedDate: date('expected_date'),
    status: varchar('status', { length: 40 }).notNull().default('pending'),
    contractId: integer('contract_id').references(() => contracts.id),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  }
);

export const goodsReceipts = pgTable(
  'goods_receipts',
  {
    id: serial('id').primaryKey(),
    number: varchar('number', { length: 100 }).notNull().unique(),
    purchaseOrderId: integer('purchase_order_id').references(() => purchaseOrdersDb.id).notNull(),
    companyKey: varchar('company_key', { length: 20 }).notNull(),
    supplierId: integer('supplier_id').references(() => suppliers.id).notNull(),
    warehouseId: integer('warehouse_id').references(() => warehouses.id),
    receivedQty: decimal('received_qty', { precision: 18, scale: 3 }).notNull(),
    rejectedQty: decimal('rejected_qty', { precision: 18, scale: 3 }).default('0'),
    receiptDate: date('receipt_date').notNull(),
    stockLotId: integer('stock_lot_id').references(() => stockLots.id),
    transactionId: integer('transaction_id').references(() => businessTransactions.id),
    status: varchar('status', { length: 40 }).notNull().default('approved'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  }
);

export const purchaseInvoicesDb = pgTable(
  'purchase_invoices',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 100 }).notNull(),
    companyKey: varchar('company_key', { length: 20 }).notNull(),
    supplierId: integer('supplier_id').references(() => suppliers.id).notNull(),
    purchaseOrderId: integer('purchase_order_id').references(() => purchaseOrdersDb.id),
    goodsReceiptId: integer('goods_receipt_id').references(() => goodsReceipts.id),
    contractId: integer('contract_id').references(() => contracts.id),
    partyId: integer('party_id').references(() => parties.id),
    invoiceDate: date('invoice_date').notNull(),
    dueDate: date('due_date'),
    amount: decimal('amount', { precision: 18, scale: 2 }).notNull(),
    paid: decimal('paid', { precision: 18, scale: 2 }).notNull().default('0'),
    balance: decimal('balance', { precision: 18, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 10 }).notNull().default('USD'),
    status: varchar('status', { length: 40 }).notNull().default('approved'),
    transactionId: integer('transaction_id').references(() => businessTransactions.id),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    supplierCodeUnique: uniqueIndex('purchase_invoices_supplier_code_uidx').on(t.supplierId, t.code),
    supplierDateIdx: index('purchase_invoices_supplier_date_idx').on(t.supplierId, t.invoiceDate),
  })
);

/* ─── Advanced Administration ─── */

export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  key: varchar('key', { length: 120 }).notNull().unique(),
  value: jsonb('value').notNull(),
  updatedBy: varchar('updated_by', { length: 255 }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const backupSchedules = pgTable('backup_schedules', {
  id: serial('id').primaryKey(),
  enabled: boolean('enabled').notNull().default(false),
  frequency: varchar('frequency', { length: 20 }).notNull().default('daily'), // hourly | daily | weekly
  intervalHours: integer('interval_hours'),
  runAtTime: varchar('run_at_time', { length: 8 }), // HH:mm
  weekday: integer('weekday'),
  storageProvider: varchar('storage_provider', { length: 40 }).notNull().default('server'),
  retentionDailyDays: integer('retention_daily_days').notNull().default(30),
  retentionWeeklyDays: integer('retention_weekly_days').notNull().default(180),
  retentionMonthlyDays: integer('retention_monthly_days').notNull().default(365),
  notes: text('notes'),
  updatedBy: varchar('updated_by', { length: 255 }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const backupRecords = pgTable(
  'backup_records',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 80 }).notNull().unique(),
    kind: varchar('kind', { length: 20 }).notNull().default('manual'), // manual | scheduled | pre_restore
    status: varchar('status', { length: 20 }).notNull().default('success'), // success | failed | running
    storageProvider: varchar('storage_provider', { length: 40 }).notNull().default('server'),
    storagePath: text('storage_path'),
    sizeBytes: integer('size_bytes').notNull().default(0),
    createdBy: varchar('created_by', { length: 255 }),
    notes: text('notes'),
    preview: jsonb('preview'),
    errorMessage: text('error_message'),
    companyKey: varchar('company_key', { length: 20 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    createdIdx: index('backup_records_created_idx').on(t.createdAt),
    statusIdx: index('backup_records_status_idx').on(t.status),
  })
);

export const recycledItems = pgTable(
  'recycled_items',
  {
    id: serial('id').primaryKey(),
    entityType: varchar('entity_type', { length: 80 }).notNull(),
    entityId: varchar('entity_id', { length: 80 }).notNull(),
    entityLabel: varchar('entity_label', { length: 255 }).notNull(),
    module: varchar('module', { length: 80 }).notNull(),
    companyKey: varchar('company_key', { length: 20 }),
    snapshot: jsonb('snapshot').notNull(),
    deletedBy: varchar('deleted_by', { length: 255 }),
    deletedAt: timestamp('deleted_at').defaultNow().notNull(),
    reason: text('reason'),
    permanentlyDeleted: boolean('permanently_deleted').notNull().default(false),
    restoredAt: timestamp('restored_at'),
    restoredBy: varchar('restored_by', { length: 255 }),
  },
  (t) => ({
    entityIdx: index('recycled_items_entity_idx').on(t.entityType, t.entityId),
    deletedIdx: index('recycled_items_deleted_idx').on(t.deletedAt),
  })
);

export const approvalRequestsDb = pgTable(
  'approval_requests',
  {
    id: serial('id').primaryKey(),
    kind: varchar('kind', { length: 40 }).notNull(),
    entityType: varchar('entity_type', { length: 80 }).notNull(),
    entityId: varchar('entity_id', { length: 80 }).notNull(),
    entityName: varchar('entity_name', { length: 255 }).notNull(),
    amount: decimal('amount', { precision: 18, scale: 2 }),
    currency: varchar('currency', { length: 10 }),
    companyKey: varchar('company_key', { length: 20 }),
    reference: varchar('reference', { length: 120 }),
    notes: text('notes'),
    riskLevel: varchar('risk_level', { length: 20 }).notNull().default('normal'), // normal | high | critical
    riskWarning: text('risk_warning'),
    requestedBy: varchar('requested_by', { length: 255 }).notNull(),
    requestedAt: timestamp('requested_at').defaultNow().notNull(),
    status: varchar('status', { length: 30 }).notNull().default('pending_approval'),
    decidedBy: varchar('decided_by', { length: 255 }),
    decidedAt: timestamp('decided_at'),
    decisionNotes: text('decision_notes'),
  },
  (t) => ({
    statusIdx: index('approval_requests_status_idx').on(t.status),
    requestedIdx: index('approval_requests_requested_idx').on(t.requestedAt),
  })
);

export const adminNotes = pgTable(
  'admin_notes',
  {
    id: serial('id').primaryKey(),
    title: varchar('title', { length: 255 }).notNull(),
    body: text('body').notNull(),
    noteType: varchar('note_type', { length: 40 }).notNull().default('personal'), // personal | team | reminder | related
    relatedEntityType: varchar('related_entity_type', { length: 80 }),
    relatedEntityId: varchar('related_entity_id', { length: 80 }),
    companyKey: varchar('company_key', { length: 20 }),
    pinned: boolean('pinned').notNull().default(false),
    reminderAt: timestamp('reminder_at'),
    reminderSent: boolean('reminder_sent').notNull().default(false),
    createdBy: varchar('created_by', { length: 255 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    reminderIdx: index('admin_notes_reminder_idx').on(t.reminderAt),
    createdIdx: index('admin_notes_created_idx').on(t.createdAt),
  })
);

export const smsTemplates = pgTable('sms_templates', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 80 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  body: text('body').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const smsMessages = pgTable(
  'sms_messages',
  {
    id: serial('id').primaryKey(),
    recipientType: varchar('recipient_type', { length: 40 }).notNull(),
    recipientName: varchar('recipient_name', { length: 255 }),
    phone: varchar('phone', { length: 50 }).notNull(),
    message: text('message').notNull(),
    templateCode: varchar('template_code', { length: 80 }),
    status: varchar('status', { length: 30 }).notNull().default('queued'), // queued | sent | failed
    providerResponse: text('provider_response'),
    sentBy: varchar('sent_by', { length: 255 }),
    companyKey: varchar('company_key', { length: 20 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    createdIdx: index('sms_messages_created_idx').on(t.createdAt),
  })
);

export const reportTemplates = pgTable(
  'report_templates',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 80 }).notNull().unique(),
    name: varchar('name', { length: 255 }).notNull(),
    module: varchar('module', { length: 80 }).notNull(),
    columns: jsonb('columns').notNull(),
    layout: jsonb('layout').notNull(),
    style: jsonb('style'),
    isDefault: boolean('is_default').notNull().default(false),
    createdBy: varchar('created_by', { length: 255 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    moduleIdx: index('report_templates_module_idx').on(t.module),
  })
);

export const currencyRateHistory = pgTable(
  'currency_rate_history',
  {
    id: serial('id').primaryKey(),
    currencyCode: varchar('currency_code', { length: 10 }).notNull(),
    oldRate: decimal('old_rate', { precision: 18, scale: 6 }),
    newRate: decimal('new_rate', { precision: 18, scale: 6 }).notNull(),
    changedBy: varchar('changed_by', { length: 255 }),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    codeIdx: index('currency_rate_history_code_idx').on(t.currencyCode),
    createdIdx: index('currency_rate_history_created_idx').on(t.createdAt),
  })
);

export const backgroundJobs = pgTable(
  'background_jobs',
  {
    id: serial('id').primaryKey(),
    jobType: varchar('job_type', { length: 40 }).notNull(), // backup | report | sms | reminder
    status: varchar('status', { length: 30 }).notNull().default('queued'),
    payload: jsonb('payload'),
    result: jsonb('result'),
    errorMessage: text('error_message'),
    createdBy: varchar('created_by', { length: 255 }),
    startedAt: timestamp('started_at'),
    finishedAt: timestamp('finished_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    typeStatusIdx: index('background_jobs_type_status_idx').on(t.jobType, t.status),
    createdIdx: index('background_jobs_created_idx').on(t.createdAt),
  })
);

export const productCategories = pgTable('product_categories', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 50 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const productUnits = pgTable('product_units', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 50 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const documentNumberingSettings = pgTable('document_numbering_settings', {
  id: serial('id').primaryKey(),
  docType: varchar('doc_type', { length: 40 }).notNull().unique(),
  prefix: varchar('prefix', { length: 40 }).notNull(),
  includeCompany: boolean('include_company').notNull().default(true),
  includeYear: boolean('include_year').notNull().default(true),
  padLength: integer('pad_length').notNull().default(4),
  updatedBy: varchar('updated_by', { length: 255 }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notificationPreferences = pgTable('notification_preferences', {
  id: serial('id').primaryKey(),
  userKey: varchar('user_key', { length: 120 }).notNull(),
  ruleKey: varchar('rule_key', { length: 80 }).notNull(),
  enabled: boolean('enabled').notNull().default(true),
  priority: varchar('priority', { length: 20 }).notNull().default('info'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
