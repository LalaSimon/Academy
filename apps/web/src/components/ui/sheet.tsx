import type { ReactNode } from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DialogOverlay } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Panel wysuwany z prawej strony; na telefonie zajmuje cały ekran. */
export function Sheet({ open, onClose, title, description, className, children }: SheetProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Popup
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-y-auto bg-popover text-popover-foreground shadow-xl outline-none duration-200 sm:max-w-md data-open:animate-in data-open:slide-in-from-right-8 data-open:fade-in-0 motion-reduce:animate-none',
            className,
          )}
        >
          <div className="flex items-start justify-between gap-4 px-5 pt-5">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-xl font-semibold tracking-tight">{title}</DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close render={<Button variant="ghost" size="icon" className="-mt-1 -mr-2" />}>
              <XIcon />
              <span className="sr-only">Zamknij</span>
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 px-5 py-5">{children}</div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
