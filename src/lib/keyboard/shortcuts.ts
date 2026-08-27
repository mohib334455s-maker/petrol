export type ShortcutId =
  | 'help'
  | 'new'
  | 'search'
  | 'edit'
  | 'refresh'
  | 'save'
  | 'receipt'
  | 'payment'
  | 'print'
  | 'more'
  | 'fullscreen'
  | 'settings'
  | 'globalSearch'
  | 'saveForm'
  | 'close';

export type ShortcutDef = {
  id: ShortcutId;
  keys: string[];
  fa: string;
  en: string;
  /** F-key label for UI hints */
  fKey?: string;
};

export const GLOBAL_SHORTCUTS: ShortcutDef[] = [
  { id: 'help', keys: ['F1'], fKey: 'F1', fa: 'راهنما / میانبرها', en: 'Help / shortcuts' },
  { id: 'new', keys: ['F2'], fKey: 'F2', fa: 'ثبت / رکورد جدید', en: 'New record' },
  { id: 'search', keys: ['F3'], fKey: 'F3', fa: 'جستجو', en: 'Search' },
  { id: 'edit', keys: ['F4'], fKey: 'F4', fa: 'ویرایش رکورد انتخاب‌شده', en: 'Edit selected' },
  { id: 'refresh', keys: ['F5'], fKey: 'F5', fa: 'بروزرسانی', en: 'Refresh' },
  { id: 'save', keys: ['F6'], fKey: 'F6', fa: 'ذخیره', en: 'Save' },
  { id: 'receipt', keys: ['F7'], fKey: 'F7', fa: 'دریافت', en: 'Receipt' },
  { id: 'payment', keys: ['F8'], fKey: 'F8', fa: 'پرداخت', en: 'Payment' },
  { id: 'print', keys: ['F9'], fKey: 'F9', fa: 'چاپ', en: 'Print' },
  { id: 'more', keys: ['F10'], fKey: 'F10', fa: 'گزارش / عملیات بیشتر', en: 'Reports / more' },
  { id: 'fullscreen', keys: ['F11'], fKey: 'F11', fa: 'تمام‌صفحه', en: 'Fullscreen' },
  { id: 'settings', keys: ['F12'], fKey: 'F12', fa: 'تنظیمات صفحه', en: 'Page settings' },
  { id: 'globalSearch', keys: ['ctrl+k', 'meta+k'], fa: 'جستجوی سراسری', en: 'Global search' },
  { id: 'saveForm', keys: ['ctrl+enter', 'meta+enter'], fa: 'ذخیره فرم', en: 'Save form' },
  { id: 'close', keys: ['escape'], fa: 'بستن / بازگشت', en: 'Close / back' },
];

export type ShortcutContext = {
  pathname: string;
  onHelp?: () => void;
  onNew?: () => void;
  onSearch?: () => void;
  onEdit?: () => void;
  onRefresh?: () => void;
  onSave?: () => void;
  onReceipt?: () => void;
  onPayment?: () => void;
  onPrint?: () => void;
  onMore?: () => void;
  onFullscreen?: () => void;
  onSettings?: () => void;
  onGlobalSearch?: () => void;
};

export function shortcutHandler(id: ShortcutId, ctx: ShortcutContext): (() => void) | undefined {
  const map: Record<ShortcutId, (() => void) | undefined> = {
    help: ctx.onHelp,
    new: ctx.onNew,
    search: ctx.onSearch,
    edit: ctx.onEdit,
    refresh: ctx.onRefresh,
    save: ctx.onSave,
    receipt: ctx.onReceipt,
    payment: ctx.onPayment,
    print: ctx.onPrint,
    more: ctx.onMore,
    fullscreen: ctx.onFullscreen,
    settings: ctx.onSettings,
    globalSearch: ctx.onGlobalSearch,
    saveForm: ctx.onSave,
    close: undefined,
  };
  return map[id];
}

export function contextShortcuts(pathname: string): Partial<Record<ShortcutId, { fa: string; en: string }>> {
  if (pathname.includes('/customers/')) {
    return {
      receipt: { fa: 'دریافت از مشتری', en: 'Customer receipt' },
      payment: { fa: '—', en: '—' },
    };
  }
  if (pathname.includes('/suppliers/')) {
    return {
      payment: { fa: 'پرداخت Supplier', en: 'Supplier payment' },
      receipt: { fa: '—', en: '—' },
    };
  }
  if (pathname.includes('/wagons/')) {
    return {
      receipt: { fa: 'عملیات واگن / تخلیه', en: 'Wagon / unload' },
    };
  }
  if (pathname.includes('/journal')) {
    return {
      save: { fa: 'ذخیره تراکنش', en: 'Save transaction' },
      new: { fa: 'تراکنش جدید', en: 'New transaction' },
    };
  }
  return {};
}

export function normalizeCombo(e: KeyboardEvent): string | null {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('ctrl');
  if (e.metaKey) parts.push('meta');
  if (e.altKey) parts.push('alt');
  if (e.shiftKey) parts.push('shift');
  const key = e.key.toLowerCase();
  if (['control', 'meta', 'alt', 'shift'].includes(key)) return null;
  parts.push(key);
  return parts.join('+');
}

export function matchShortcut(e: KeyboardEvent, keys: string[]): boolean {
  if (keys.includes('escape') && e.key === 'Escape') return true;
  const combo = normalizeCombo(e);
  if (!combo) return false;
  return keys.some((k) => k.toLowerCase() === combo);
}
