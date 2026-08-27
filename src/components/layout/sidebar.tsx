'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import { useAuthStore, canManageUsers, canManageRoles } from '@/lib/auth-store';
import { canViewProfitLoss, usePermissionsStore } from '@/lib/permissions';
import { useCompanyStore } from '@/lib/company-store';
import { moduleKeysForRole, deniedChildrenForRole } from '@/lib/role-access';
import { useCustomRolesStore } from '@/lib/custom-roles-store';
import { CompanyLogo } from '@/components/brand/company-logo';
import { SwitchUserControl } from '@/components/layout/switch-user';
import { companyBrandName } from '@/lib/brand';
import type { NavKey } from '@/lib/i18n/messages';
import {
  longestActiveChild,
  modulePrimaryHref,
  navModules,
  type NavModule,
} from '@/lib/navigation';

export function Sidebar() {
  const pathname = usePathname();
  const { t, tn, dir, locale } = useI18n();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const navExpanded = useUiStore((s) => s.navExpanded);
  const toggleNavExpanded = useUiStore((s) => s.toggleNavExpanded);
  const setNavExpanded = useUiStore((s) => s.setNavExpanded);
  const [flyout, setFlyout] = useState<string | null>(null);
  const closeTimer = useRef<number | null>(null);
  const isRtl = dir === 'rtl';
  const role = useAuthStore((s) => s.role);
  const company = useCompanyStore((s) => s.company);
  const companyName = companyBrandName(company, locale);
  const profitLossRoles = usePermissionsStore((s) => s.profitLossRoles);
  const customRoles = useCustomRolesStore((s) => s.roles);
  const pnlOk = canViewProfitLoss(role, profitLossRoles);
  const allowedModules = new Set(moduleKeysForRole(role, customRoles));
  const deniedPages = new Set(deniedChildrenForRole(role, customRoles));

  const visibleModules = navModules
    .filter((mod) => role === 'admin' || allowedModules.has(mod.key))
    .map((mod) => {
      let children = mod.children?.filter((c) => !deniedPages.has(c.key));
      if (mod.key === 'settings') {
        if (!canManageUsers(role)) {
          children = children?.filter((c) => c.key !== 'users');
        }
        if (!canManageRoles(role)) {
          children = children?.filter((c) => c.key !== 'roles');
        }
      }
      if (mod.key === 'finance' && !pnlOk) {
        children = children?.filter((c) => c.key !== 'profitLoss');
      }
      return children === mod.children ? mod : { ...mod, children };
    });

  useEffect(() => {
    navModules.forEach((mod) => {
      if (longestActiveChild(mod.children, pathname)) setNavExpanded(mod.key, true);
    });
  }, [pathname, setNavExpanded]);

  useEffect(() => {
    setMobileNavOpen(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- route changes also invalidate the local flyout.
    setFlyout(null);
  }, [pathname, setMobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileNavOpen]);

  const closeMobile = () => setMobileNavOpen(false);

  const openFlyout = (key: string) => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setFlyout(key);
  };

  const scheduleCloseFlyout = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setFlyout(null), 160);
  };

  return (
    <>
      {mobileNavOpen ? (
        <button
          type="button"
          aria-label={t('close')}
          className="fixed inset-0 z-30 bg-[var(--text-primary)]/45 lg:hidden"
          onClick={closeMobile}
        />
      ) : null}

      <aside
        className={cn(
          'sidebar-shell fixed top-0 z-40 flex h-[100dvh] flex-col overflow-x-hidden transition-transform duration-300 ease-out',
          'start-0 border-e border-[var(--sidebar-border)]',
          collapsed ? 'lg:w-[76px]' : 'w-[min(100vw-1.5rem,272px)] lg:w-[268px]',
          mobileNavOpen
            ? 'translate-x-0'
            : isRtl
              ? 'translate-x-full lg:translate-x-0'
              : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div
          className={cn(
            'relative flex h-16 shrink-0 items-center overflow-hidden',
            collapsed ? 'justify-between gap-1 px-2 lg:justify-center lg:px-1' : 'justify-between gap-2 px-3'
          )}
        >
          <Link
            href="/dashboard"
            onClick={closeMobile}
            className={cn(
              'flex min-w-0 items-center rounded-lg py-1',
              collapsed ? 'max-w-full lg:justify-center lg:px-0' : 'gap-3 px-1'
            )}
          >
            <CompanyLogo
              company={company}
              size="md"
              compactLg={collapsed}
              className="min-w-0 shrink"
              dark
            />
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[var(--sidebar-text)]">{companyName}</p>
                <p className="truncate text-[11px] text-[var(--sidebar-muted)]">{t('appName')}</p>
              </div>
            ) : null}
          </Link>
          <div className="flex items-center">
            <button
              type="button"
              onClick={closeMobile}
              className="rounded-lg p-2 text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)] lg:hidden"
              aria-label={t('close')}
            >
              <X className="h-5 w-5" />
            </button>
            {!collapsed ? (
              <button
                type="button"
                onClick={toggleSidebar}
                className="hidden rounded-lg p-2 text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)] lg:inline-flex"
                title={t('collapseSidebar')}
              >
                {isRtl ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            ) : null}
          </div>
        </div>

        {collapsed ? (
          <div className="relative hidden justify-center py-1 lg:flex">
            <button
              type="button"
              onClick={toggleSidebar}
              className="rounded-lg p-2 text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]"
              title={t('expandSidebar')}
            >
              {isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        ) : null}

        <nav className="relative flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-1 overscroll-contain">
          <div className="space-y-0.5">
            {visibleModules.map((mod) => (
              <NavItem
                key={mod.key}
                mod={mod}
                pathname={pathname}
                collapsed={collapsed}
                isRtl={isRtl}
                navExpanded={navExpanded}
                flyout={flyout}
                tn={tn}
                closeMobile={closeMobile}
                toggleNavExpanded={toggleNavExpanded}
                openFlyout={openFlyout}
                scheduleCloseFlyout={scheduleCloseFlyout}
              />
            ))}
          </div>
        </nav>

        <div className="relative shrink-0 space-y-2 border-t border-[var(--sidebar-border)] p-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
          {!collapsed ? (
            <div className="flex items-center gap-2.5 rounded-lg bg-[var(--sidebar-hover-bg)] px-2.5 py-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--sidebar-text)] text-xs font-bold text-[var(--sidebar-bg)]">
                م
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--sidebar-text)]">{t('systemManager')}</p>
                <p className="text-[11px] text-[var(--sidebar-muted)]">{t('admin')}</p>
              </div>
            </div>
          ) : null}
          {!collapsed ? (
            <div className="rounded-lg px-1 py-1 text-[var(--sidebar-text)]">
              <SwitchUserControl />
            </div>
          ) : null}
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              title={t('logout')}
              className={cn(
                'flex items-center rounded-lg text-[var(--sidebar-muted)] transition hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]',
                collapsed
                  ? 'mx-auto h-11 w-11 justify-center'
                  : 'w-full gap-2.5 px-2.5 py-2 text-[13px] font-medium'
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.7} />
              {!collapsed ? <span>{t('logout')}</span> : null}
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}

function NavItem({
  mod,
  pathname,
  collapsed,
  isRtl,
  navExpanded,
  flyout,
  tn,
  closeMobile,
  toggleNavExpanded,
  openFlyout,
  scheduleCloseFlyout,
}: {
  mod: NavModule;
  pathname: string;
  collapsed: boolean;
  isRtl: boolean;
  navExpanded: Record<string, boolean>;
  flyout: string | null;
  tn: (key: NavKey) => string;
  closeMobile: () => void;
  toggleNavExpanded: (key: string) => void;
  openFlyout: (key: string) => void;
  scheduleCloseFlyout: () => void;
}) {
  const Icon = mod.icon;
  const primary = modulePrimaryHref(mod);
  const hasChildren = !!mod.children?.length;
  const activeChild = longestActiveChild(mod.children, pathname);
  const selfActive = !!mod.href && pathname === mod.href;
  const pageActive = selfActive || !!activeChild;
  const isOpen = hasChildren ? (navExpanded[mod.key] ?? !!activeChild) : false;
  const showFlyout = collapsed && flyout === mod.key;
  const itemRef = useRef<HTMLDivElement>(null);
  const [flyPos, setFlyPos] = useState({ top: 0, inset: 84 });

  useLayoutEffect(() => {
    if (!showFlyout || !itemRef.current) return;
    const r = itemRef.current.getBoundingClientRect();
    const maxTop = Math.max(12, window.innerHeight - 320);
    setFlyPos({
      top: Math.min(r.top, maxTop),
      inset: isRtl ? window.innerWidth - r.left + 8 : r.right + 8,
    });
  }, [showFlyout, isRtl]);

  return (
    <div
      ref={itemRef}
      className="relative"
      onMouseEnter={() => {
        if (collapsed) openFlyout(mod.key);
      }}
      onMouseLeave={() => {
        if (collapsed) scheduleCloseFlyout();
      }}
    >
      <div
        className={cn(
          'group flex min-h-10 items-center rounded-lg transition',
          collapsed ? 'lg:justify-center' : 'gap-0.5',
          selfActive && 'font-semibold'
        )}
      >
        {!collapsed && hasChildren ? (
          <button
            type="button"
            onClick={() => toggleNavExpanded(mod.key)}
            className="shrink-0 rounded-lg p-2 text-[var(--sidebar-muted)] hover:text-[var(--sidebar-text)]"
            aria-expanded={isOpen}
          >
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 transition-transform duration-200',
                isOpen ? 'rotate-0' : '-rotate-90'
              )}
            />
          </button>
        ) : null}

        {collapsed && hasChildren ? (
          <button
            type="button"
            title={tn(mod.key)}
            onClick={() => openFlyout(mod.key)}
            className={cn(
              'relative flex h-11 w-11 items-center justify-center rounded-lg text-[var(--sidebar-muted)] transition hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]',
              pageActive && 'bg-[var(--sidebar-active-bg)] text-[var(--sidebar-text)] before:absolute before:inset-y-2 before:start-0 before:w-0.5 before:rounded-full before:bg-[var(--sidebar-active-border)]'
            )}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </button>
        ) : (
          <Link
            href={primary}
            onClick={closeMobile}
            title={tn(mod.key)}
            className={cn(
              'relative flex min-h-10 flex-1 items-center py-2 text-[var(--sidebar-muted)] transition hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]',
              collapsed ? 'justify-center px-0 lg:mx-auto lg:h-11 lg:w-11' : 'gap-3 px-2.5',
              pageActive && 'rounded-lg bg-[var(--sidebar-active-bg)] text-[var(--sidebar-text)] before:absolute before:inset-y-2 before:start-0 before:w-0.5 before:rounded-full before:bg-[var(--sidebar-active-border)]'
            )}
          >
            <Icon
              className={cn(
                'h-[18px] w-[18px] shrink-0',
                selfActive || (collapsed && pageActive)
                  ? 'text-[var(--sidebar-text)]'
                  : 'text-[var(--sidebar-muted)] group-hover:text-[var(--sidebar-text)]'
              )}
              strokeWidth={1.7}
            />
            {!collapsed ? (
              <span className="truncate text-[13px] font-semibold text-[var(--sidebar-text)]">{tn(mod.key)}</span>
            ) : null}
          </Link>
        )}
      </div>

      {showFlyout ? (
        <div
          className="sidebar-flyout fixed z-50 hidden w-60 rounded-lg border p-2 lg:block"
          style={
            isRtl
              ? { top: flyPos.top, right: flyPos.inset }
              : { top: flyPos.top, left: flyPos.inset }
          }
          onMouseEnter={() => openFlyout(mod.key)}
          onMouseLeave={scheduleCloseFlyout}
        >
          <p className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--sidebar-muted)]">
            {tn(mod.key)}
          </p>
          {hasChildren ? (
            mod.children!.map((child) => {
              const childActive = activeChild?.href === child.href;
              return (
                <Link
                  key={child.href}
                  href={child.href}
                  className={cn(
                    'relative block rounded-md px-2.5 py-2 text-[13px] text-[var(--sidebar-muted)] transition hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]',
                    childActive && 'bg-[var(--sidebar-active-bg)] font-semibold text-[var(--sidebar-text)] before:absolute before:inset-y-2 before:start-0 before:w-0.5 before:rounded-full before:bg-[var(--sidebar-active-border)]'
                  )}
                >
                  {tn(child.key)}
                </Link>
              );
            })
          ) : (
            <Link
              href={primary}
              className={cn(
                'relative block rounded-md px-2.5 py-2 text-[13px] text-[var(--sidebar-muted)] transition hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]',
                selfActive && 'bg-[var(--sidebar-active-bg)] font-semibold text-[var(--sidebar-text)] before:absolute before:inset-y-2 before:start-0 before:w-0.5 before:rounded-full before:bg-[var(--sidebar-active-border)]'
              )}
            >
              {tn(mod.key)}
            </Link>
          )}
        </div>
      ) : null}

      {!collapsed && hasChildren && isOpen ? (
        <div className="mb-1 mt-0.5 space-y-0.5 ps-10">
          {mod.children!.map((child) => {
            const childActive = activeChild?.href === child.href;
            return (
              <Link
                key={child.href}
                href={child.href}
                onClick={closeMobile}
                className={cn(
                  'relative block min-h-9 rounded-md px-2.5 py-2 text-[12.5px] text-[var(--sidebar-muted)] transition hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]',
                  childActive && 'bg-[var(--sidebar-active-bg)] font-semibold text-[var(--sidebar-text)] before:absolute before:inset-y-2 before:start-0 before:w-0.5 before:rounded-full before:bg-[var(--sidebar-active-border)]'
                )}
              >
                {tn(child.key)}
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
