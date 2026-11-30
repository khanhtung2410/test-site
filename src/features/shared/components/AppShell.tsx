import Link from 'next/link';
import type { ReactNode } from 'react';
import { RoleSwitch } from '@/features/shared/components/RoleSwitch';
import { navLink } from '@/features/shared/components/ui';

type NavItem = { href: string; label: string };

export function AppShell({
  title,
  role,
  navItems,
  navLabel,
  children,
}: {
  title: string;
  role: 'teacher' | 'admin';
  navItems: NavItem[];
  navLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--color-neutral-50)]">
      <header className="border-b border-[var(--color-neutral-200)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
          <p className="text-sm font-medium text-[var(--color-neutral-900)]">{title}</p>
          <div className="ml-auto">
            <RoleSwitch current={role} />
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 md:flex-row">
        <nav aria-label={navLabel} className="flex flex-wrap gap-1 md:w-56 md:flex-col">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className={navLink}>
              {item.label}
            </Link>
          ))}
        </nav>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
