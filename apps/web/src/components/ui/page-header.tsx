import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface Props {
  title: ReactNode;
  /** Najważniejsze fakty pod tytułem. */
  meta?: ReactNode;
  back?: { to: string; label: string };
  children?: ReactNode;
}

/** Nagłówek każdej strony: skąd przyszedłem, gdzie jestem, co mogę zrobić. */
export function PageHeader({ title, meta, back, children }: Props) {
  return (
    <header>
      {back && (
        <Link to={back.to} className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {meta && <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">{meta}</div>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}
