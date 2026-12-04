'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { navLink } from '@/features/shared/components/ui';
import { isActiveHref, type NavItem } from '@/features/shared/lib/nav';

const sidebarId = 'app-sidebar';

function NavigationLinks({
  navItems,
  navLabel,
  onNavigate,
  isActive,
}: {
  navItems: NavItem[];
  navLabel: string;
  onNavigate: () => void;
  isActive?: (item: NavItem) => boolean;
}) {
  return (
    <nav aria-label={navLabel} className="flex flex-col gap-1">
      {navItems.map((item) => {
        const active = isActive?.(item) ?? false;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            onClick={onNavigate}
            className={`${navLink} ${
              active
                ? 'bg-[var(--color-surface)] text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]'
                : 'text-[var(--color-surface)] hover:bg-[var(--color-primary-hover)]!'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function ActiveNavigation({
  navItems,
  navLabel,
  onNavigate,
}: {
  navItems: NavItem[];
  navLabel: string;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const currentSearch = useSearchParams().toString();

  return (
    <NavigationLinks
      navItems={navItems}
      navLabel={navLabel}
      onNavigate={onNavigate}
      isActive={(item) => isActiveHref(pathname, currentSearch, item.href, navItems)}
    />
  );
}

export function AppShell({
  title,
  userName: _userName,
  navItems,
  navLabel,
  children,
}: {
  title: string;
  userName: string;
  navItems: NavItem[];
  navLabel: string;
  children: ReactNode;
}) {
  void _userName;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!sidebarOpen) return;
    const aside = asideRef.current;
    const focusable = () =>
      Array.from(aside?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []);
    focusable()[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
        openButtonRef.current?.focus();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!aside?.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setSidebarOpen(false);
    };
    media.addEventListener('change', closeOnDesktop);
    return () => media.removeEventListener('change', closeOnDesktop);
  }, []);

  const closeDrawer = () => {
    setSidebarOpen(false);
    openButtonRef.current?.focus();
  };

  return (
    <div className="min-h-screen bg-[var(--color-neutral-50)]">
      <aside
        ref={asideRef}
        id={sidebarId}
        role={sidebarOpen ? 'dialog' : undefined}
        aria-modal={sidebarOpen ? true : undefined}
        aria-label={sidebarOpen ? navLabel : undefined}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-[var(--color-primary)] px-3 py-4 text-[var(--color-surface)] transition-transform duration-200 ${
          sidebarOpen ? 'visible translate-x-0' : 'invisible -translate-x-full lg:visible'
        } lg:translate-x-0`}
      >
        <Suspense
          fallback={
            <NavigationLinks
              navItems={navItems}
              navLabel={navLabel}
              onNavigate={() => {
                setSidebarOpen(false);
                openButtonRef.current?.focus();
              }}
            />
          }
        >
          <ActiveNavigation
            navItems={navItems}
            navLabel={navLabel}
            onNavigate={() => {
              setSidebarOpen(false);
              openButtonRef.current?.focus();
            }}
          />
        </Suspense>
      </aside>
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Đóng điều hướng"
          onClick={closeDrawer}
          className="fixed inset-0 z-40 min-h-[44px] bg-[var(--color-neutral-900)]/40 lg:hidden"
        />
      )}
      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-[var(--color-neutral-200)] bg-[var(--color-surface)]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2 sm:px-6 lg:px-8">
            <button
              ref={openButtonRef}
              type="button"
              aria-label="Mở điều hướng"
              aria-controls={sidebarId}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-3 py-2 text-sm font-medium lg:hidden"
            >
              <span aria-hidden="true">☰</span>
            </button>
            <p className="font-[family-name:var(--font-heading)] text-sm font-medium uppercase tracking-[0.08em] text-[var(--color-neutral-900)]">
              {title}
            </p>
            <div className="ml-auto">
              <LogoutButton />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
