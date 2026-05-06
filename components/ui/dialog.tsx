import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Shared dialog root based on Base UI.
 */
export function Dialog({
  disablePointerDismissal = false,
  ...props
}: React.ComponentProps<typeof BaseDialog.Root>) {
  return (
    <BaseDialog.Root
      disablePointerDismissal={disablePointerDismissal}
      {...props}
    />
  );
}

/**
 * Shared dialog trigger button element.
 */
export const DialogTrigger = BaseDialog.Trigger;

/**
 * Shared dialog portal.
 */
export const DialogPortal = BaseDialog.Portal;

/**
 * Shared dialog title primitive.
 */
export const DialogTitle = BaseDialog.Title;

/**
 * Shared dialog description primitive.
 */
export const DialogDescription = BaseDialog.Description;

/**
 * Shared dialog close primitive.
 */
export const DialogClose = BaseDialog.Close;

/**
 * Shared dialog content with the project's dark visual language.
 */
export function DialogContent({
  children,
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Popup>) {
  return (
    <DialogPortal>
      <BaseDialog.Backdrop
        data-slot="dialog-backdrop"
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0"
      />
      <BaseDialog.Popup
        data-slot="dialog-content"
        className={cn(
          'fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[min(92vw,34rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden overscroll-contain rounded-[1.5rem] border border-border bg-card px-0.5 py-5 text-white shadow-[0_1.75rem_5rem_rgba(0,0,0,0.45)] outline-none transition-all data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 sm:max-h-[calc(100dvh-3rem)]',
          className,
        )}
        {...props}
      >
        <div className="dialog-scrollbar min-h-0 flex-1 overflow-y-auto rounded-[1.25rem] px-[1.375rem] py-1 pr-1 sm:px-[1.625rem] sm:py-2">
          {children}
        </div>
        <DialogClose className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20">
          <X aria-hidden="true" className="h-4 w-4" />
          <span className="sr-only">Fermer</span>
        </DialogClose>
      </BaseDialog.Popup>
    </DialogPortal>
  );
}

/**
 * Shared vertical dialog header.
 */
export function DialogHeader({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return <div className={cn('space-y-3 pr-10', className)} {...props} />;
}

/**
 * Shared dialog footer.
 */
export function DialogFooter({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return <div className={cn('mt-6', className)} {...props} />;
}
