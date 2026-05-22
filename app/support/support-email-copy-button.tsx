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

    const timeoutId = window.setTimeout(
      () => setCopied(false),
      COPIED_FEEDBACK_MS,
    );

    return () => window.clearTimeout(timeoutId);
  }, [copied]);

  const copyEmail = async () => {
    await navigator.clipboard.writeText(email);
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
