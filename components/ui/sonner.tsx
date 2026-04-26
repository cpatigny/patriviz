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
  '--normal-bg': 'var(--app-panel)',
  '--normal-text': 'white',
  '--normal-border': 'var(--app-border)',
  '--success-bg': 'var(--app-panel)',
  '--success-text': 'white',
  '--success-border': 'var(--app-border)',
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
            'border border-app-border bg-app-panel text-white shadow-[0_18px_50px_rgba(0,0,0,0.35)]',
          title: 'text-sm font-medium',
          description: 'text-sm text-zinc-400',
          actionButton:
            'bg-white text-zinc-950 transition-colors hover:bg-[#e3e7ec]',
          cancelButton:
            'border border-app-border bg-app-fill-subtle text-white transition-colors hover:bg-app-fill-hover',
          success: 'border border-app-border bg-app-panel text-white',
          error: 'border border-red-500/25 bg-red-950/90 text-red-100',
        },
      }}
      {...props}
    />
  );
}
