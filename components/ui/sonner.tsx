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

const toasterStyle = {
  '--normal-bg': 'var(--card)',
  '--normal-text': 'white',
  '--normal-border': 'var(--border)',
  '--success-bg': 'var(--card)',
  '--success-text': 'white',
  '--success-border': 'var(--border)',
  '--error-bg': 'rgb(127 29 29 / 0.9)',
  '--error-text': 'rgb(254 202 202)',
  '--error-border': 'rgb(248 113 113 / 0.25)',
  '--border-radius': '1rem',
} as CSSProperties;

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
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={toasterStyle}
      toastOptions={{
        classNames: {
          toast:
            'border border-border bg-card text-white shadow-[0_1.125rem_3.125rem_rgba(0,0,0,0.35)]',
          title: 'text-sm font-medium',
          description: 'text-sm text-muted-foreground',
          actionButton:
            'bg-white text-zinc-950 transition-colors hover:bg-app-action-primary-hover',
          cancelButton:
            'border border-border bg-muted text-white transition-colors hover:bg-app-fill-hover',
          success: 'border border-border bg-card text-white',
          error: 'border border-red-500/25 bg-red-950/90 text-red-100',
        },
      }}
      {...props}
    />
  );
}
