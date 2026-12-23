import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Nazwany fragment strony z opcjonalną akcją po prawej. */
export function Section({ title, action, className, children }: { title: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={className}>
      <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Lista wierszy w jednej ramce. */
export function RowList({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('divide-y divide-border overflow-hidden rounded-lg border border-border bg-card', className)}>{children}</div>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">{children}</div>;
}
