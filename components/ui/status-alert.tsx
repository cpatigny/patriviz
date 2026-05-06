import { CircleAlert, CircleCheckBig, Info, TriangleAlert } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { Alert, AlertDescription, AlertTitle } from './alert';

const statusAlertVariants = cva('', {
  variants: {
    variant: {
      error:
        'border-red-700/60 bg-[#241315] text-red-400 [&_[data-slot=alert-description]]:text-red-400 [&_[data-slot=alert-title]]:text-red-300 [&_svg]:text-red-500',
      info: 'border-border bg-muted text-white [&_[data-slot=alert-description]]:text-muted-foreground [&_[data-slot=alert-title]]:text-white [&_svg]:text-app-accent-soft',
      notice:
        'border-[#6a4812] bg-[#1f1710] text-[#f3b228] [&_[data-slot=alert-description]]:text-[#c0ae89] [&_[data-slot=alert-title]]:text-[#f3b228] [&_svg]:text-[#f3b228]',
      success:
        'border-emerald-500/20 bg-emerald-500/12 text-emerald-50 [&_[data-slot=alert-description]]:text-emerald-100/90 [&_[data-slot=alert-title]]:text-emerald-50 [&_svg]:text-emerald-300',
      warning:
        'border-amber-500/20 bg-amber-500/12 text-amber-50 [&_[data-slot=alert-description]]:text-amber-100/90 [&_[data-slot=alert-title]]:text-amber-50 [&_svg]:text-amber-300',
    },
  },
  defaultVariants: {
    variant: 'info',
  },
});

const statusAlertIcons = {
  error: CircleAlert,
  info: Info,
  notice: TriangleAlert,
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
