'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { pickLocaleLabel } from './label-map';
import { messages, type Locale, type MessageKey, type NavKey } from './messages';

import type { QuickAccessId } from '@/lib/quick-access/catalog';
import { DEFAULT_QUICK_ACCESS_ORDER } from '@/lib/quick-access/catalog';

export type ColorMode = 'light' | 'emerald-dark';
export type QuickAccessPlacement = 'header' | 'bottom';

interface UiState {
  locale: Locale;
  calendarType: 'jalali' | 'gregorian';
  baseCurrency: string;
  colorMode: ColorMode;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  navExpanded: Record<string, boolean>;
  /** Dashboard widget prefs */
  dashShowBanks: boolean;
  dashShowAlerts: boolean;
  quickAccessPlacement: QuickAccessPlacement;
  quickAccessOrder: QuickAccessId[];
  setLocale: (locale: Locale) => void;
  setCalendarType: (type: 'jalali' | 'gregorian') => void;
  setBaseCurrency: (currency: string) => void;
  setColorMode: (mode: ColorMode) => void;
  toggleColorMode: () => void;
  toggleLocale: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  toggleMobileNav: () => void;
  toggleNavExpanded: (key: string) => void;
  setNavExpanded: (key: string, open: boolean) => void;
  setDashShowBanks: (v: boolean) => void;
  setDashShowAlerts: (v: boolean) => void;
  setQuickAccessPlacement: (v: QuickAccessPlacement) => void;
  setQuickAccessOrder: (order: QuickAccessId[]) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      locale: 'fa',
      calendarType: 'jalali',
      baseCurrency: 'USD',
      colorMode: 'light',
      sidebarCollapsed: false,
      mobileNavOpen: false,
      navExpanded: {},
      dashShowBanks: true,
      dashShowAlerts: true,
      quickAccessPlacement: 'header',
      quickAccessOrder: DEFAULT_QUICK_ACCESS_ORDER,
      setLocale: (locale) => set({ locale }),
      setCalendarType: (calendarType) => set({ calendarType }),
      setBaseCurrency: (baseCurrency) => set({ baseCurrency }),
      setColorMode: (colorMode) => set({ colorMode }),
      toggleColorMode: () =>
        set({
          colorMode: get().colorMode === 'light' ? 'emerald-dark' : 'light',
        }),
      toggleLocale: () =>
        set({ locale: get().locale === 'fa' ? 'en' : 'fa' }),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebar: () =>
        set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
      toggleMobileNav: () =>
        set({ mobileNavOpen: !get().mobileNavOpen }),
      toggleNavExpanded: (key) =>
        set({
          navExpanded: {
            ...get().navExpanded,
            [key]: !get().navExpanded[key],
          },
        }),
      setNavExpanded: (key, open) =>
        set({
          navExpanded: {
            ...get().navExpanded,
            [key]: open,
          },
        }),
      setDashShowBanks: (dashShowBanks) => set({ dashShowBanks }),
      setDashShowAlerts: (dashShowAlerts) => set({ dashShowAlerts }),
      setQuickAccessPlacement: (quickAccessPlacement) => set({ quickAccessPlacement }),
      setQuickAccessOrder: (quickAccessOrder) => set({ quickAccessOrder }),
    }),
    { name: 'erp-ui-prefs' }
  )
);

export function useI18n() {
  const locale = useUiStore((s) => s.locale);
  const dict = messages[locale];
  const t = (key: MessageKey) => dict[key] as string;
  const tn = (key: NavKey) => dict.nav[key];
  const dir = locale === 'fa' ? 'rtl' : 'ltr';
  const tx = (fa: string, en: string) => (locale === 'en' ? en : fa);
  const pick = (label: string) => pickLocaleLabel(label, locale);
  return { locale, dir, t, tn, dict, tx, pick };
}
