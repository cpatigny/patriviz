'use client';

import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  ANALYTICS_EVENTS,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
  captureAnalyticsEvent,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

const COPIED_FEEDBACK_MS = 1800;

type SupportEmailCopyButtonProps = {
  email: string;
};

/**
 * Copies the public support email address without replacing the main mailto
 * contact action.
 *
 * @param props Support email address to copy to the clipboard.
 * @returns Icon button with short copied feedback.
 */
export function SupportEmailCopyButton({ email }: SupportEmailCopyButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timeoutId = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);

    return () => clearTimeout(timeoutId);
  }, [copied]);

  const copyEmail = async () => {
    await navigator.clipboard.writeText(email);
    captureAnalyticsEvent(ANALYTICS_EVENTS.publicActionClicked, {
      action: ANALYTICS_PUBLIC_ACTIONS.supportEmailCopied,
      pathname: APP_ROUTES.support,
      source: ANALYTICS_SOURCES.public,
    });
    setCopied(true);
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={cn(
                'border border-transparent bg-transparent text-muted-foreground/75',
                'hover:border-border hover:bg-transparent hover:text-zinc-200',
                'focus-visible:border-border focus-visible:ring-white/20',
              )}
              aria-label={
                copied ? 'Adresse support copiée' : 'Copier l’adresse support'
              }
              onClick={() => {
                void copyEmail();
              }}
            />
          }
        >
          {copied ? (
            <Check aria-hidden="true" className="h-3.5 w-3.5" />
          ) : (
            <Copy aria-hidden="true" className="h-3.5 w-3.5" />
          )}
        </TooltipTrigger>
        <TooltipContent>{copied ? 'Copié' : 'Copier'}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
