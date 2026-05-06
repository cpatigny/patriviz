import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import * as React from 'react';

import { cn } from '@/lib/utils';

const sheetVariants = {
  left: 'left-0 border-r data-[ending-style]:-translate-x-full data-[starting-style]:-translate-x-full',
  right:
    'right-0 border-l data-[ending-style]:translate-x-full data-[starting-style]:translate-x-full',
} as const;

type SheetSide = keyof typeof sheetVariants;

/**
 * Shared sheet root based on Base UI dialog primitives.
 */
export const Sheet = BaseDialog.Root;

/**
 * Shared sheet trigger element.
 */
export const SheetTrigger = BaseDialog.Trigger;

/**
 * Shared sheet close element.
 */
export const SheetClose = BaseDialog.Close;

/**
 * Shared sheet title primitive.
 */
export const SheetTitle = BaseDialog.Title;

/**
 * Shared sheet description primitive.
 */
export const SheetDescription = BaseDialog.Description;

/**
 * Shared sheet content used for mobile drawers.
 */
export function SheetContent({
  children,
  className,
  side = 'left',
  ...props
}: React.ComponentProps<typeof BaseDialog.Popup> & {
  side?: SheetSide;
}) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/28 backdrop-blur-sm transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
      <BaseDialog.Popup
        className={cn(
          'fixed inset-y-0 z-50 flex w-[min(88vw,22rem)] flex-col overflow-hidden bg-card text-white shadow-[0_1.75rem_5rem_rgba(0,0,0,0.45)] outline-none transition-transform duration-200 ease-out',
          sheetVariants[side],
          className,
        )}
        {...props}
      >
        <div className="dialog-scrollbar min-h-0 flex-1 overflow-y-auto px-6 py-6">
          {children}
        </div>
        <SheetClose className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20">
          <X aria-hidden="true" className="h-4 w-4" />
          <span className="sr-only">Fermer</span>
        </SheetClose>
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  );
}

/**
 * Shared vertical sheet header.
 */
export function SheetHeader({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return <div className={cn('space-y-3 pr-10', className)} {...props} />;
}
