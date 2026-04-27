import * as React from 'react';
import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';

import { cn } from '@/lib/utils';

/**
 * Shared alert dialog root based on Base UI.
 */
export const AlertDialog = BaseAlertDialog.Root;

/**
 * Shared alert dialog portal.
 */
export const AlertDialogPortal = BaseAlertDialog.Portal;

/**
 * Shared alert dialog title primitive.
 */
export const AlertDialogTitle = BaseAlertDialog.Title;

/**
 * Shared alert dialog description primitive.
 */
export const AlertDialogDescription = BaseAlertDialog.Description;

/**
 * Shared alert dialog close primitive.
 */
export const AlertDialogClose = BaseAlertDialog.Close;

/**
 * Shared alert dialog content with the project's dark visual language.
 */
export function AlertDialogContent({
  children,
  className,
  ...props
}: React.ComponentProps<typeof BaseAlertDialog.Popup>) {
  return (
    <AlertDialogPortal>
      <BaseAlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
      <BaseAlertDialog.Popup
        className={cn(
          'fixed top-1/2 left-1/2 z-50 w-[min(92vw,30rem)] -translate-x-1/2 -translate-y-1/2 rounded-[24px] border border-app-border bg-app-panel p-6 text-white outline-none transition-all data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 sm:p-7',
          className,
        )}
        {...props}
      >
        {children}
      </BaseAlertDialog.Popup>
    </AlertDialogPortal>
  );
}

/**
 * Shared vertical alert dialog header.
 */
export function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return <div className={cn('space-y-3', className)} {...props} />;
}

/**
 * Shared alert dialog footer.
 */
export function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    />
  );
}
