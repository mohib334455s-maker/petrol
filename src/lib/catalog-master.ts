/**
 * Central Master Data for Turkman ERP (Afghanistan / Dari-first).
 * All forms must consume these catalogs — do not hard-code per page.
 */

export const MEASUREMENT_UNITS = [
  { code: 'TON', fa: 'تن', en: 'Ton', decimalPrecision: 3, active: true },
  { code: 'CTN', fa: 'کارتن', en: 'Carton', decimalPrecision: 0, active: true },
  { code: 'BAG', fa: 'خریطه', en: 'Bag', decimalPrecision: 0, active: true },
  { code: 'BTL', fa: 'بوتل', en: 'Bottle', decimalPrecision: 0, active: true },
  { code: 'LTR', fa: 'لیتر', en: 'Liter', decimalPrecision: 2, active: true },
  { code: 'KG', fa: 'کیلو', en: 'Kilogram', decimalPrecision: 2, active: true },
  { code: 'BBL', fa: 'بشکه', en: 'Barrel', decimalPrecision: 2, active: true },
  { code: 'M3', fa: 'متر مکعب', en: 'Cubic meter', decimalPrecision: 3, active: true },
  { code: 'PCS', fa: 'عدد', en: 'Piece', decimalPrecision: 0, active: true },
] as const;

export type UnitCode = (typeof MEASUREMENT_UNITS)[number]['code'];

export const MASTER_CURRENCIES = [
  { code: 'AFN', fa: 'افغانی', en: 'Afghani', symbol: '؋', active: true },
  { code: 'USD', fa: 'دالر امریکا', en: 'US Dollar', symbol: '$', active: true },
  { code: 'EUR', fa: 'یورو', en: 'Euro', symbol: '€', active: true },
  { code: 'CNY', fa: 'یوان چین', en: 'Chinese Yuan', symbol: '¥', active: true },
  { code: 'PKR', fa: 'روپیه پاکستان', en: 'Pakistani Rupee', symbol: 'Rs', active: true },
  { code: 'IRR', fa: 'ریال ایران', en: 'Iranian Rial', symbol: '﷼', active: true },
  { code: 'AED', fa: 'درهم امارات', en: 'UAE Dirham', symbol: 'د.إ', active: true },
] as const;

export type CurrencyCode = (typeof MASTER_CURRENCIES)[number]['code'];

export const MASTER_LOCATIONS = [
  { code: 'KBL', fa: 'کابل', en: 'Kabul', type: 'city' as const },
  { code: 'MZR', fa: 'مزار شریف', en: 'Mazar-e-Sharif', type: 'city' as const },
  { code: 'HRT', fa: 'هرات', en: 'Herat', type: 'city' as const },
  { code: 'KDH', fa: 'قندهار', en: 'Kandahar', type: 'city' as const },
  { code: 'JBD', fa: 'جلال‌آباد', en: 'Jalalabad', type: 'city' as const },
  { code: 'KDZ', fa: 'کندز', en: 'Kunduz', type: 'city' as const },
  { code: 'BLH', fa: 'بلخ', en: 'Balkh', type: 'city' as const },
  { code: 'HLM', fa: 'هلمند', en: 'Helmand', type: 'city' as const },
  { code: 'NMZ', fa: 'نیمروز', en: 'Nimroz', type: 'city' as const },
  { code: 'HRTN', fa: 'حیرتان', en: 'Hairatan', type: 'border' as const },
  { code: 'AQN', fa: 'آقینه', en: 'Aqina', type: 'border' as const },
  { code: 'TRG', fa: 'تورغندی', en: 'Torghundi', type: 'border' as const },
  { code: 'ISL', fa: 'اسلام قلعه', en: 'Islam Qala', type: 'border' as const },
  { code: 'SHK', fa: 'شیرخان بندر', en: 'Sherkhan Bandar', type: 'port' as const },
] as const;

export const MASTER_PORTS = [
  { code: 'PORT-HRTN', fa: 'بندر حیرتان', en: 'Hairatan Port', locationCode: 'HRTN' },
  { code: 'PORT-AQN', fa: 'بندر آقینه', en: 'Aqina Port', locationCode: 'AQN' },
  { code: 'PORT-TRG', fa: 'بندر تورغندی', en: 'Torghundi Port', locationCode: 'TRG' },
  { code: 'PORT-SHK', fa: 'بندر شیرخان', en: 'Sherkhan Port', locationCode: 'SHK' },
  { code: 'PORT-ISL', fa: 'بندر اسلام قلعه', en: 'Islam Qala Port', locationCode: 'ISL' },
] as const;

/** @deprecated Ports are seeded; keep empty for backward compat with portLabel fallback */
export const STORAGE_PORTS: Array<{ code: string; fa: string; en: string }> = MASTER_PORTS.map(
  (p) => ({ code: p.code, fa: p.fa, en: p.en })
);

export type PortCode = string;

export const MASTER_COUNTRIES = [
  { code: 'AF', fa: 'افغانستان', en: 'Afghanistan' },
  { code: 'TM', fa: 'ترکمنستان', en: 'Turkmenistan' },
  { code: 'UZ', fa: 'ازبکستان', en: 'Uzbekistan' },
  { code: 'TJ', fa: 'تاجیکستان', en: 'Tajikistan' },
  { code: 'KZ', fa: 'قزاقستان', en: 'Kazakhstan' },
  { code: 'PK', fa: 'پاکستان', en: 'Pakistan' },
  { code: 'IR', fa: 'ایران', en: 'Iran' },
  { code: 'CN', fa: 'چین', en: 'China' },
  { code: 'AE', fa: 'امارات متحده عربی', en: 'UAE' },
] as const;

export const MASTER_PROVINCES = [
  { code: 'KABUL', fa: 'کابل', en: 'Kabul' },
  { code: 'BALKH', fa: 'بلخ', en: 'Balkh' },
  { code: 'HERAT', fa: 'هرات', en: 'Herat' },
  { code: 'KANDAHAR', fa: 'قندهار', en: 'Kandahar' },
  { code: 'NANGARHAR', fa: 'ننگرهار', en: 'Nangarhar' },
  { code: 'KUNDUZ', fa: 'کندز', en: 'Kunduz' },
  { code: 'FARYAB', fa: 'فاریاب', en: 'Faryab' },
  { code: 'HELMAND', fa: 'هلمند', en: 'Helmand' },
  { code: 'NIMROZ', fa: 'نیمروز', en: 'Nimroz' },
] as const;

export const PRODUCT_CATEGORIES = [
  { code: 'FUEL', fa: 'مواد نفتی', en: 'Petroleum' },
  { code: 'FERT', fa: 'کود کیمیاوی', en: 'Fertilizer' },
  { code: 'CORN', fa: 'جواری', en: 'Corn' },
  { code: 'SUGAR', fa: 'شکر', en: 'Sugar' },
  { code: 'WHEAT', fa: 'گندم', en: 'Wheat' },
  { code: 'FLOUR', fa: 'آرد', en: 'Flour' },
  { code: 'OIL', fa: 'روغن', en: 'Edible oil' },
  { code: 'GRAIN', fa: 'غله‌جات', en: 'Grains' },
  { code: 'CEMENT', fa: 'سمنت و ساختمانی', en: 'Cement & building' },
] as const;

export type CategoryCode = (typeof PRODUCT_CATEGORIES)[number]['code'];

export type MasterProduct = {
  code: string;
  name: string;
  nameEn: string;
  unit: string;
  unitCode: UnitCode;
  allowedUnitCodes: UnitCode[];
  category: CategoryCode;
  decimalAllowed: boolean;
  defaultPrecision: number;
  active: boolean;
};

export const MASTER_PRODUCTS: MasterProduct[] = [
  {
    code: 'DIESEL',
    name: 'دیزل',
    nameEn: 'Diesel',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'LTR'],
    category: 'FUEL',
    decimalAllowed: true,
    defaultPrecision: 3,
    active: true,
  },
  {
    code: 'PETROL',
    name: 'پطرول',
    nameEn: 'Petrol',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'LTR'],
    category: 'FUEL',
    decimalAllowed: true,
    defaultPrecision: 3,
    active: true,
  },
  {
    code: 'PETROL-92',
    name: 'پطرول ۹۲',
    nameEn: 'Petrol 92',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'LTR'],
    category: 'FUEL',
    decimalAllowed: true,
    defaultPrecision: 3,
    active: true,
  },
  {
    code: 'GAS',
    name: 'گاز',
    nameEn: 'Gas',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'M3'],
    category: 'FUEL',
    decimalAllowed: true,
    defaultPrecision: 3,
    active: true,
  },
  {
    code: 'LPG',
    name: 'LPG',
    nameEn: 'LPG',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'KG'],
    category: 'FUEL',
    decimalAllowed: true,
    defaultPrecision: 3,
    active: true,
  },
  {
    code: 'UREA',
    name: 'کود اوره',
    nameEn: 'Urea fertilizer',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'BAG'],
    category: 'FERT',
    decimalAllowed: true,
    defaultPrecision: 2,
    active: true,
  },
  {
    code: 'DAP',
    name: 'کود DAP',
    nameEn: 'DAP fertilizer',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'BAG'],
    category: 'FERT',
    decimalAllowed: true,
    defaultPrecision: 2,
    active: true,
  },
  {
    code: 'CORN',
    name: 'جواری',
    nameEn: 'Corn',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'BAG'],
    category: 'CORN',
    decimalAllowed: true,
    defaultPrecision: 2,
    active: true,
  },
  {
    code: 'SUGAR',
    name: 'شکر',
    nameEn: 'Sugar',
    unit: 'خریطه',
    unitCode: 'BAG',
    allowedUnitCodes: ['BAG', 'KG', 'TON'],
    category: 'SUGAR',
    decimalAllowed: false,
    defaultPrecision: 0,
    active: true,
  },
  {
    code: 'WHEAT',
    name: 'گندم',
    nameEn: 'Wheat',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'BAG'],
    category: 'WHEAT',
    decimalAllowed: true,
    defaultPrecision: 2,
    active: true,
  },
  {
    code: 'FLOUR',
    name: 'آرد',
    nameEn: 'Flour',
    unit: 'خریطه',
    unitCode: 'BAG',
    allowedUnitCodes: ['BAG', 'KG'],
    category: 'FLOUR',
    decimalAllowed: false,
    defaultPrecision: 0,
    active: true,
  },
  {
    code: 'COOKING-OIL',
    name: 'روغن خوراکی',
    nameEn: 'Cooking oil',
    unit: 'کارتن',
    unitCode: 'CTN',
    allowedUnitCodes: ['CTN', 'BTL', 'LTR'],
    category: 'OIL',
    decimalAllowed: false,
    defaultPrecision: 0,
    active: true,
  },
  {
    code: 'OIL',
    name: 'روغن',
    nameEn: 'Edible oil',
    unit: 'کارتن',
    unitCode: 'CTN',
    allowedUnitCodes: ['CTN', 'BTL'],
    category: 'OIL',
    decimalAllowed: false,
    defaultPrecision: 0,
    active: true,
  },
  {
    code: 'RICE',
    name: 'برنج',
    nameEn: 'Rice',
    unit: 'خریطه',
    unitCode: 'BAG',
    allowedUnitCodes: ['BAG', 'KG'],
    category: 'GRAIN',
    decimalAllowed: false,
    defaultPrecision: 0,
    active: true,
  },
  {
    code: 'TEA',
    name: 'چای',
    nameEn: 'Tea',
    unit: 'کارتن',
    unitCode: 'CTN',
    allowedUnitCodes: ['CTN', 'KG'],
    category: 'GRAIN',
    decimalAllowed: false,
    defaultPrecision: 0,
    active: true,
  },
  {
    code: 'CEMENT',
    name: 'سمنت',
    nameEn: 'Cement',
    unit: 'تن',
    unitCode: 'TON',
    allowedUnitCodes: ['TON', 'BAG'],
    category: 'CEMENT',
    decimalAllowed: true,
    defaultPrecision: 2,
    active: true,
  },
];

export const PAYMENT_METHODS = [
  { code: 'cash', fa: 'نقد', en: 'Cash' },
  { code: 'bank', fa: 'بانک', en: 'Bank' },
  { code: 'exchange', fa: 'صرافی', en: 'Exchange' },
  { code: 'credit', fa: 'قرض', en: 'Credit' },
  { code: 'mixed', fa: 'ترکیبی', en: 'Mixed' },
] as const;

export const EXPENSE_CATEGORIES = [
  { code: 'freight', fa: 'ترانسپورت', en: 'Freight' },
  { code: 'customs', fa: 'گمرک', en: 'Customs' },
  { code: 'unload', fa: 'تخلیه', en: 'Unloading' },
  { code: 'demurrage', fa: 'توقف واگن', en: 'Wagon demurrage' },
  { code: 'storage', fa: 'کرایه ذخیره', en: 'Storage rent' },
  { code: 'salary', fa: 'معاش', en: 'Salary' },
  { code: 'travel', fa: 'سفر', en: 'Travel' },
  { code: 'docs', fa: 'اسناد', en: 'Documentation' },
  { code: 'bank', fa: 'بانک', en: 'Bank' },
  { code: 'exchange', fa: 'صرافی', en: 'Exchange' },
  { code: 'commission', fa: 'کمیشن', en: 'Commission' },
  { code: 'service', fa: 'خدمات', en: 'Services' },
  { code: 'other', fa: 'سایر', en: 'Other' },
] as const;

export const VEHICLE_TYPES = [
  { code: 'wagon', fa: 'واگن', en: 'Wagon' },
  { code: 'tanker', fa: 'تانکر', en: 'Tanker' },
  { code: 'lorry', fa: 'لاری', en: 'Lorry' },
  { code: 'container', fa: 'کانتینر', en: 'Container' },
  { code: 'truck', fa: 'موتر باربری', en: 'Cargo truck' },
] as const;

export const CUSTOMER_TYPES = [
  { code: 'wholesale', fa: 'عمده‌فروش', en: 'Wholesaler' },
  { code: 'company', fa: 'شرکت', en: 'Company' },
  { code: 'person', fa: 'شخص', en: 'Person' },
  { code: 'agent', fa: 'نماینده', en: 'Agent' },
  { code: 'shop', fa: 'فروشگاه', en: 'Shop' },
  { code: 'gov', fa: 'دولتی', en: 'Government' },
] as const;

export const SUPPLIER_TYPES = [
  { code: 'trader', fa: 'تجار', en: 'Trader' },
  { code: 'producer', fa: 'تولیدکننده', en: 'Producer' },
  { code: 'transporter', fa: 'ترانسپورت', en: 'Transporter' },
  { code: 'oil', fa: 'نفتی', en: 'Oil company' },
  { code: 'other', fa: 'سایر', en: 'Other' },
] as const;

export const PAYMENT_TERMS = [
  { code: 'cash', fa: 'نقدی', en: 'Cash' },
  { code: 'net7', fa: '۷ روز', en: 'Net 7' },
  { code: 'net15', fa: '۱۵ روز', en: 'Net 15' },
  { code: 'net30', fa: '۳۰ روز', en: 'Net 30' },
  { code: 'advance', fa: 'پیش‌پرداخت', en: 'Advance' },
] as const;

export const CASH_ACCOUNTS = [
  { code: 'CASH-KBL', fa: 'صندوق مرکزی کابل', en: 'Kabul main cash', company: 'arya' as const },
  { code: 'CASH-MZR', fa: 'صندوق مزار', en: 'Mazar cash', company: 'arya' as const },
  { code: 'CASH-HRTN', fa: 'صندوق حیرتان', en: 'Hairatan cash', company: 'arya' as const },
  { code: 'CASH-TKM', fa: 'صندوق ترکمن پطرولیم', en: 'Turkmen cash', company: 'turkmen' as const },
] as const;

export const BANK_ACCOUNTS = [
  { code: 'BANK-AIB', fa: 'افغانستان انترنشنل بانک', en: 'Afghanistan International Bank' },
  { code: 'BANK-AZIZI', fa: 'عزیزی بانک', en: 'Azizi Bank' },
  { code: 'BANK-MILI', fa: 'بانک ملی افغانستان', en: 'Bank Millie Afghan' },
] as const;

export const EXCHANGE_HOUSES_SEED = [
  { code: 'EX-PAMIR', fa: 'صرافی پامیر', en: 'Pamir Exchange' },
  { code: 'EX-BALKH', fa: 'صرافی بلخ', en: 'Balkh Exchange' },
  { code: 'EX-ARYANA', fa: 'صرافی آریانا', en: 'Aryana Exchange' },
] as const;

export const DOCUMENT_TYPES = [
  { code: 'cmr', fa: 'CMR', en: 'CMR' },
  { code: 'invoice', fa: 'بل', en: 'Invoice' },
  { code: 'weight', fa: 'توزین', en: 'Weight slip' },
  { code: 'customs', fa: 'اسناد گمرکی', en: 'Customs docs' },
  { code: 'contract', fa: 'قرارداد', en: 'Contract' },
  { code: 'other', fa: 'سایر', en: 'Other' },
] as const;

export function findProduct(codeOrName: string) {
  return MASTER_PRODUCTS.find(
    (p) => p.code === codeOrName || p.name === codeOrName || p.nameEn === codeOrName
  );
}

export function unitsForProduct(productCode: string) {
  const p = findProduct(productCode);
  const codes = p?.allowedUnitCodes ?? (MEASUREMENT_UNITS.map((u) => u.code) as UnitCode[]);
  return MEASUREMENT_UNITS.filter((u) => codes.includes(u.code));
}

export function unitLabel(codeOrName: string, locale: 'fa' | 'en' = 'fa') {
  const found = MEASUREMENT_UNITS.find(
    (u) => u.code === codeOrName || u.fa === codeOrName || u.en === codeOrName
  );
  if (!found) return codeOrName || (locale === 'en' ? 'Ton' : 'تن');
  return locale === 'en' ? found.en : found.fa;
}

export function currencyLabel(code: string, locale: 'fa' | 'en' = 'fa') {
  const c = MASTER_CURRENCIES.find((x) => x.code === code);
  if (!c) return code;
  return locale === 'en' ? `${c.code} — ${c.en}` : `${c.code} — ${c.fa}`;
}

export function locationLabel(codeOrName: string, locale: 'fa' | 'en' = 'fa') {
  const loc = MASTER_LOCATIONS.find(
    (l) => l.code === codeOrName || l.fa === codeOrName || l.en === codeOrName
  );
  if (!loc) return codeOrName;
  return locale === 'en' ? loc.en : loc.fa;
}

export function portLabel(
  codeOrName: string,
  locale: 'fa' | 'en' = 'fa',
  ports?: Array<{ code: string; name: string; nameEn?: string }>
) {
  if (ports?.length) {
    const found = ports.find(
      (p) => p.code === codeOrName || p.name === codeOrName || p.nameEn === codeOrName
    );
    if (found) return locale === 'en' ? found.nameEn || found.name : found.name;
  }
  const found = MASTER_PORTS.find(
    (p) => p.code === codeOrName || p.fa === codeOrName || p.en === codeOrName
  );
  if (!found) return codeOrName;
  return locale === 'en' ? found.en : found.fa;
}

export function unitSelectOptions(locale: 'fa' | 'en' = 'fa', productCode?: string) {
  const list = productCode ? unitsForProduct(productCode) : MEASUREMENT_UNITS.filter((u) => u.active);
  return list.map((u) => ({
    value: u.fa,
    label: locale === 'en' ? `${u.en} (${u.fa})` : u.fa,
  }));
}

export function currencySelectOptions(locale: 'fa' | 'en' = 'fa') {
  return MASTER_CURRENCIES.filter((c) => c.active).map((c) => ({
    value: c.code,
    label: currencyLabel(c.code, locale),
  }));
}

export function locationSelectOptions(locale: 'fa' | 'en' = 'fa') {
  return MASTER_LOCATIONS.map((l) => ({
    value: l.fa,
    label: locale === 'en' ? `${l.en} (${l.fa})` : l.fa,
  }));
}

export function portSelectOptions(
  locale: 'fa' | 'en' = 'fa',
  ports?: Array<{ code: string; name: string; nameEn?: string }>
) {
  if (ports?.length) {
    return ports.map((p) => ({
      value: p.name,
      label: locale === 'en' ? `${p.nameEn || p.name} (${p.name})` : p.name,
    }));
  }
  return MASTER_PORTS.map((p) => ({
    value: p.fa,
    label: locale === 'en' ? `${p.en} (${p.fa})` : p.fa,
  }));
}

export function countrySelectOptions(locale: 'fa' | 'en' = 'fa') {
  return MASTER_COUNTRIES.map((c) => ({
    value: c.fa,
    label: locale === 'en' ? c.en : c.fa,
  }));
}

export function paymentMethodOptions(locale: 'fa' | 'en' = 'fa') {
  return PAYMENT_METHODS.map((m) => ({
    value: m.code,
    label: locale === 'en' ? m.en : m.fa,
  }));
}

export function expenseCategoryOptions(locale: 'fa' | 'en' = 'fa') {
  return EXPENSE_CATEGORIES.map((e) => ({
    value: e.fa,
    label: locale === 'en' ? e.en : e.fa,
  }));
}

export function vehicleTypeOptions(locale: 'fa' | 'en' = 'fa') {
  return VEHICLE_TYPES.map((v) => ({
    value: v.fa,
    label: locale === 'en' ? v.en : v.fa,
  }));
}

export function cashAccountOptions(locale: 'fa' | 'en' = 'fa', company?: 'arya' | 'turkmen') {
  return CASH_ACCOUNTS.filter((a) => !company || a.company === company).map((a) => ({
    value: a.fa,
    label: locale === 'en' ? a.en : a.fa,
  }));
}

export function bankAccountOptions(locale: 'fa' | 'en' = 'fa') {
  return BANK_ACCOUNTS.map((b) => ({
    value: b.fa,
    label: locale === 'en' ? b.en : b.fa,
  }));
}

export function exchangeHouseOptions(locale: 'fa' | 'en' = 'fa') {
  return EXCHANGE_HOUSES_SEED.map((e) => ({
    value: e.fa,
    label: locale === 'en' ? e.en : e.fa,
  }));
}

/** Payment source accounts for active company + method. */
export function paymentSourceOptions(
  method: 'cash' | 'bank' | 'exchange',
  locale: 'fa' | 'en' = 'fa',
  company?: 'arya' | 'turkmen'
) {
  if (method === 'cash') return cashAccountOptions(locale, company);
  if (method === 'bank') return bankAccountOptions(locale);
  return exchangeHouseOptions(locale);
}

export function paymentTermsOptions(locale: 'fa' | 'en' = 'fa') {
  return PAYMENT_TERMS.map((t) => ({
    value: t.code,
    label: locale === 'en' ? t.en : t.fa,
  }));
}

export function customerTypeOptions(locale: 'fa' | 'en' = 'fa') {
  return CUSTOMER_TYPES.map((t) => ({
    value: t.code,
    label: locale === 'en' ? t.en : t.fa,
  }));
}

export function supplierTypeOptions(locale: 'fa' | 'en' = 'fa') {
  return SUPPLIER_TYPES.map((t) => ({
    value: t.code,
    label: locale === 'en' ? t.en : t.fa,
  }));
}

/** Normalize for duplicate checks (حیرتان / Hairatan / بندر حیرتان). */
export function normalizeMasterKey(raw: string) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^بندر\s+/, '')
    .replace(/^port\s+/i, '');
}

export function isDuplicateMasterName(
  candidate: string,
  existing: string[],
  aliases: string[] = []
) {
  const key = normalizeMasterKey(candidate);
  const pool = [...existing, ...aliases].map(normalizeMasterKey);
  return pool.includes(key);
}
