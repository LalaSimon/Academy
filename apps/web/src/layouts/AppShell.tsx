import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { Download, LogOut, Menu, Moon, Sun, type LucideIcon } from 'lucide-react';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Sheet } from '@/components/ui/sheet';
import { useLogout } from '@/hooks/useAuth';
import { useReportDownload } from '@/hooks/useReports';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { useThemeStore } from '@/store/theme.store';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Liczba spraw do załatwienia obok etykiety. */
  count?: number;
  end?: boolean;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

interface Props {
  sections: NavSection[];
  /** Najczęściej używane pozycje na dolnym pasku telefonu (do 4). */
  mobileItems: NavItem[];
}

const rowClass =
  'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors md:py-2 text-sidebar-muted hover:text-sidebar-foreground outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring';

function Count({ value }: { value?: number }) {
  if (!value) return null;
  return (
    <span className="font-semibold text-[#ffd98a]">
      {value}
      <span className="sr-only"> do załatwienia</span>
    </span>
  );
}

function NavSections({ sections }: { sections: NavSection[] }) {
  return sections.map((section, i) => (
    <div key={section.label ?? i} className="space-y-0.5">
      {section.label && <p className="px-3 pt-4 pb-1 text-sm font-semibold text-sidebar-foreground">{section.label}</p>}
      {section.items.map(({ to, label, icon: Icon, count, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => cn(rowClass, isActive && 'bg-sidebar-accent font-medium text-sidebar-foreground')}
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate">{label}</span>
          <Count value={count} />
        </NavLink>
      ))}
    </div>
  ));
}

function AccountActions() {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const { download, loading } = useReportDownload();
  const { isDark, toggle } = useThemeStore();

  return (
    <div className="space-y-0.5">
      <p className="truncate px-3 pb-1 text-sm text-sidebar-foreground" title={user?.email}>
        {user?.firstName} {user?.lastName}
      </p>
      <button type="button" onClick={toggle} className={rowClass}>
        {isDark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
        {isDark ? 'Tryb jasny' : 'Tryb ciemny'}
      </button>
      <button type="button" disabled={!!loading} onClick={() => void download('my-data')} className={rowClass}>
        <Download className="size-4" aria-hidden />
        {loading ? 'Przygotowuję…' : 'Pobierz moje dane'}
      </button>
      <button type="button" onClick={() => logout.mutate()} className={rowClass}>
        <LogOut className="size-4" aria-hidden />
        Wyloguj
      </button>
    </div>
  );
}

/** Wspólna powłoka wszystkich paneli: menu z boku, a na telefonie pasek na dole. */
export function AppShell({ sections, mobileItems }: Props) {
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  const isDark = useThemeStore((s) => s.isDark);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    return () => document.documentElement.classList.remove('dark');
  }, [isDark]);

  // „Wstecz” zostawia przeglądarce przywrócenie miejsca na liście
  useEffect(() => {
    if (navigation !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigation]);

  return (
    <div className="min-h-dvh bg-background md:flex">
      <aside className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col overflow-y-auto bg-sidebar px-3 py-5 text-sidebar-foreground md:flex">
        <div className="flex items-center justify-between pb-5 pl-3">
          <span className="text-lg font-semibold">Academy</span>
          <NotificationBell />
        </div>
        <nav aria-label="Główne" className="flex-1">
          <NavSections sections={sections} />
        </nav>
        <div className="pt-6">
          <AccountActions />
        </div>
      </aside>

      <header className="flex h-12 items-center justify-between bg-sidebar px-4 text-sidebar-foreground md:hidden">
        <span className="font-semibold">Academy</span>
        <NotificationBell />
      </header>

      <main className="min-w-0 flex-1 overflow-x-auto pb-20 md:pb-0">
        {/* Klucz zeruje stan strony przy przejściu, np. między profilami dzieci. */}
        <div key={pathname} className="mx-auto max-w-7xl p-4 md:p-8">
          <Outlet />
        </div>
      </main>

      <nav
        aria-label="Skróty"
        className="fixed inset-x-0 bottom-0 z-40 flex bg-sidebar px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden"
      >
        {mobileItems.map(({ to, label, icon: Icon, count, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-md py-1.5 text-xs text-sidebar-muted',
                isActive && 'bg-sidebar-accent font-medium text-sidebar-foreground',
              )
            }
          >
            <Icon className="size-5" aria-hidden />
            <span className="flex max-w-full gap-1 truncate">
              {label} <Count value={count} />
            </span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-md py-1.5 text-xs text-sidebar-muted"
        >
          <Menu className="size-5" aria-hidden />
          Menu
        </button>
      </nav>

      <Sheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="Menu"
        className="bg-sidebar text-sidebar-foreground"
      >
        <nav aria-label="Wszystkie strony" className="pb-6" onClick={() => setMenuOpen(false)}>
          <NavSections sections={sections} />
        </nav>
        <AccountActions />
      </Sheet>
    </div>
  );
}
