'use client';

import { useEffect } from 'react';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { MobileNav } from '@/components/layout/mobile-nav';
import { DesktopQuickBar } from '@/components/layout/desktop-quick-bar';
import { BottomQuickAccess } from '@/components/layout/bottom-quick-access';
import { LocaleEffects } from '@/components/layout/locale-effects';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import { useCompanyStore } from '@/lib/company-store';
import { clampCompany } from '@/lib/company-access';
import { syncRolesToServer, useCustomRolesStore } from '@/lib/custom-roles-store';
import { hydrateMasterData } from '@/lib/api/master-data-client';
import { useOpsStore } from '@/lib/ops-store';
import { KeyboardProvider } from '@/components/keyboard/keyboard-provider';
import { cn } from '@/lib/utils';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { dir } = useI18n();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const colorMode = useUiStore((s) => s.colorMode);
  const setSession = useAuthStore((s) => s.setSession);
  const role = useAuthStore((s) => s.role);
  const companyAccess = useAuthStore((s) => s.companyAccess);
  const customRoles = useCustomRolesStore((s) => s.roles);
  const { company, setCompany } = useCompanyStore();
  const hydrateMasterDataCache = useOpsStore((s) => s.hydrateMasterDataCache);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute(
      'data-theme',
      colorMode === 'emerald-dark' ? 'emerald-dark' : 'light'
    );
  }, [colorMode]);

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) setSession(data.user);
      })
      .catch(() => undefined);
  }, [setSession]);

  useEffect(() => {
    const next = clampCompany(company, companyAccess);
    if (next !== company) setCompany(next);
  }, [company, companyAccess, setCompany]);

  useEffect(() => {
    if (role !== 'admin') return;
    void syncRolesToServer(customRoles);
  }, [role, customRoles]);

  useEffect(() => {
    void (async () => {
      const data = await hydrateMasterData(company);
      hydrateMasterDataCache({
        companyKey: company,
        customers: data.customers,
        suppliers: data.suppliers,
        products: data.products,
        warehouses: data.warehouses,
        banks: data.banks,
        exchangeHouses: data.exchangeHouses,
      });
    })();
  }, [company, hydrateMasterDataCache]);

  useEffect(() => {
    const beat = () => {
      void fetch('/api/auth/presence', { method: 'POST', credentials: 'include' });
    };
    beat();
    const id = window.setInterval(beat, 45_000);
    return () => window.clearInterval(id);
  }, []);

  const dark = colorMode === 'emerald-dark';

  return (
    <KeyboardProvider>
    <div
      className={cn('min-h-[100dvh] bg-[var(--background)] transition-colors', dark && 'theme-emerald-dark')}
      dir={dir}
    >
      <LocaleEffects />
      <Sidebar />
      <div
        className={cn(
          'min-w-0 transition-all duration-300',
          collapsed ? 'lg:ms-[76px]' : 'lg:ms-[268px]'
        )}
      >
        <Header />
        <main className="page-main px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-5 lg:px-7 lg:pb-8 max-lg:pb-[max(5.5rem,env(safe-area-inset-bottom))]">
          {children}
        </main>
      </div>
      <DesktopQuickBar />
      <BottomQuickAccess />
      <MobileNav />
    </div>
    </KeyboardProvider>
  );
}
