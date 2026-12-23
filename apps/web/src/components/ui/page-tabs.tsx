import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface PageTab {
  id: string;
  label: string;
  hint?: ReactNode;
}

/** Zakładka żyje w adresie, więc działa „wstecz”, odświeżenie i wysłanie linku. */
export function usePageTab(tabs: PageTab[], param = 'widok') {
  const [params] = useSearchParams();
  const wanted = params.get(param);
  return tabs.find((t) => t.id === wanted)?.id ?? tabs[0].id;
}

export function PageTabs({ tabs, active, param = 'widok', label }: { tabs: PageTab[]; active: string; param?: string; label: string }) {
  return (
    <nav aria-label={label} className="flex gap-6 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <Link
          key={t.id}
          to={t.id === tabs[0].id ? '?' : `?${param}=${t.id}`}
          aria-current={t.id === active ? 'page' : undefined}
          className={cn(
            '-mb-px shrink-0 border-b-2 border-transparent py-2.5 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:bg-muted',
            t.id === active && 'border-primary font-medium text-foreground',
          )}
        >
          {t.label}
          {t.hint != null && ' '}
          {t.hint != null && <span className="ml-1 text-muted-foreground tabular-nums">{t.hint}</span>}
        </Link>
      ))}
    </nav>
  );
}
