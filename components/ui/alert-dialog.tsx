import * as React from 'react';
import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import { AlertTriangle } from 'lucide-react';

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
 * Shared alert dialog trigger primitive.
 */
export const AlertDialogTrigger = BaseAlertDialog.Trigger;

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
      <BaseAlertDialog.Backdrop className="pointer-events-auto fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
      <BaseAlertDialog.Popup
        className={cn(
          'pointer-events-auto fixed top-1/2 left-1/2 z-[71] flex max-h-[calc(100dvh-2rem)] w-[min(92vw,30rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden overscroll-contain rounded-[1.5rem] border border-border bg-card px-0.5 py-5 text-white outline-none transition-[opacity,transform] data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 sm:max-h-[calc(100dvh-3rem)]',
          className,
        )}
        {...props}
      >
        <div className="dialog-scrollbar min-h-0 flex-1 overflow-y-auto rounded-[1.25rem] px-[1.375rem] py-1 sm:px-[1.625rem] sm:py-2">
          {children}
        </div>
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

/**
 * Shared secondary cancel action for alert dialog footers.
 */
export function AlertDialogCancelButton({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogClose>) {
  return (
    <AlertDialogClose
      className={cn(
        'inline-flex h-11 items-center justify-center rounded-xl border border-border bg-transparent px-4 text-sm font-medium text-zinc-200 transition-colors hover:border-app-border-hover hover:bg-muted hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Shared destructive confirmation icon used by delete/archive dialogs.
 */
export function AlertDialogDangerIcon({
  className,
  iconClassName,
  ...props
}: React.ComponentProps<'div'> & {
  iconClassName?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex h-14 w-14 items-center justify-center self-center rounded-full bg-app-danger-icon-surface text-red-500',
        className,
      )}
      {...props}
    >
      <AlertTriangle
        aria-hidden="true"
        className={cn('h-5 w-5', iconClassName)}
      />
    </div>
  );
}

/**
 * Shared centered warning header used by destructive and archive confirmations.
 */
export function AlertDialogDangerHeader({
  description,
  title,
}: {
  description: React.ReactNode;
  title: React.ReactNode;
}) {
  return (
    <AlertDialogHeader className="items-center text-center">
      <AlertDialogDangerIcon />
      <div className="space-y-2">
        <AlertDialogTitle className="text-lg font-semibold text-white">
          {title}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
          {description}
        </AlertDialogDescription>
      </div>
    </AlertDialogHeader>
  );
}
