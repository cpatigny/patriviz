'use client';

import type { CSSProperties } from 'react';

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

export const toasterStyle = {
  '--normal-bg': 'var(--card)',
  '--normal-text': 'var(--foreground)',
  '--normal-border': 'var(--border)',
  '--success-bg': 'var(--card)',
  '--success-text': 'var(--foreground)',
  '--success-border': 'var(--border)',
  '--error-bg': 'rgb(254 242 242)',
  '--error-text': 'rgb(127 29 29)',
  '--error-border': 'rgb(248 113 113 / 0.35)',
  '--border-radius': '1rem',
} as CSSProperties;

export const toasterToastClassNames = {
  toast:
    'border border-border bg-card text-foreground shadow-[0_1.125rem_3.125rem_rgba(0,0,0,0.35)] dark:text-white',
  title: 'text-sm font-medium',
  description: 'text-sm text-muted-foreground',
  actionButton:
    'bg-white text-zinc-950 transition-colors hover:bg-app-action-primary-hover',
  cancelButton:
    'border border-border bg-muted text-foreground transition-colors hover:bg-app-fill-hover dark:text-white',
  success: 'border border-border bg-card text-foreground dark:text-white',
  error:
    'border border-red-500/35 bg-red-50 text-red-900 dark:border-red-500/25 dark:bg-red-950/90 dark:text-red-100',
} satisfies NonNullable<ToasterProps['toastOptions']>['classNames'];

/**
 * Shared toast host for lightweight success and error feedback.
 */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      className="toaster group"
      closeButton
      visibleToasts={4}
      icons={{
        success: <CircleCheckIcon className="size-4 text-emerald-300" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: (
          <OctagonXIcon className="size-4 text-red-700 dark:text-red-300" />
        ),
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={toasterStyle}
      toastOptions={{
        classNames: toasterToastClassNames,
      }}
      {...props}
    />
  );
}
