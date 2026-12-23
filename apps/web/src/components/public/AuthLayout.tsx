import { useState, type ComponentProps, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { WeekPlan } from '@/components/public/WeekPlan';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props {
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
}

/** Every page before the portal: form on the left, sample week on the right. */
export function AuthLayout({ title, intro, children }: Props) {
  return (
    <div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-2">
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" className="w-fit text-lg font-semibold tracking-tight">Academy</Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {intro && <div className="mt-2 text-sm leading-relaxed text-muted-foreground">{intro}</div>}
          {children && <div className="mt-7">{children}</div>}
        </div>
      </main>
      <aside className="hidden items-center overflow-hidden bg-sidebar py-10 pl-14 lg:flex">
        {/* Runs off the edge on purpose */}
        <WeekPlan className="w-[42rem] shrink-0 shadow-xl" />
      </aside>
    </div>
  );
}

export function Field({ id, label, hint, ...props }: ComponentProps<'input'> & { id: string; label: ReactNode; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="h-10" {...props} />
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function PasswordField({ id, label, hint, ...props }: ComponentProps<'input'> & { id: string; label: string; hint?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} type={visible ? 'text' : 'password'} required className="h-10 pr-11" {...props} />
        <button
          type="button"
          aria-label={visible ? 'Ukryj hasło' : 'Pokaż hasło'}
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-lg bg-destructive-subtle px-4 py-3 text-sm text-destructive">{children}</p>;
}

export function TextLink(props: ComponentProps<typeof Link>) {
  return <Link className="font-medium text-primary underline-offset-4 hover:underline" {...props} />;
}
