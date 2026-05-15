import { CircleAlert, CircleCheckBig, Info, TriangleAlert } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { Alert, AlertDescription, AlertTitle } from './alert';

const statusAlertVariants = cva('', {
  variants: {
    variant: {
      error:
        'border-red-700/60 bg-app-danger-icon-surface text-red-400 [&_[data-slot=alert-description]]:text-red-400 [&_[data-slot=alert-title]]:text-red-300 [&_svg]:text-red-500',
      info: 'border-border bg-muted text-white [&_[data-slot=alert-description]]:text-muted-foreground [&_[data-slot=alert-title]]:text-white [&_svg]:text-app-accent-soft',
      warning:
        'border-app-warning-border bg-app-warning-surface text-app-warning-text [&_[data-slot=alert-description]]:text-app-warning-text-muted [&_[data-slot=alert-title]]:text-app-warning-text [&_svg]:text-app-warning-text',
      success:
        'border-emerald-500/20 bg-emerald-500/12 text-emerald-50 [&_[data-slot=alert-description]]:text-emerald-100/90 [&_[data-slot=alert-title]]:text-emerald-50 [&_svg]:text-emerald-300',
    },
  },
  defaultVariants: {
    variant: 'info',
  },
});

const statusAlertIcons = {
  error: CircleAlert,
  info: Info,
  success: CircleCheckBig,
  warning: TriangleAlert,
} as const;

type StatusAlertProps = VariantProps<typeof statusAlertVariants> & {
  action?: ReactNode | undefined;
  className?: string | undefined;
  description: ReactNode;
  id?: string | undefined;
  title?: string | undefined;
};

type StatusAlertVariant = NonNullable<StatusAlertProps['variant']>;

/**
 * Shared inline alert component for form and admin feedback states.
 */
export function StatusAlert({
  action,
  className,
  description,
  id,
  title,
  variant = 'info',
}: StatusAlertProps) {
  const Icon = statusAlertIcons[variant as StatusAlertVariant];

  return (
    <Alert id={id} className={cn(statusAlertVariants({ variant }), className)}>
      <Icon aria-hidden="true" className="mr-1 size-4" />
      {title ? <AlertTitle>{title}</AlertTitle> : null}
      <AlertDescription>{description}</AlertDescription>
      {action ? (
        <div className="mt-3 group-has-[>svg]/alert:col-start-2">{action}</div>
      ) : null}
    </Alert>
  );
}
