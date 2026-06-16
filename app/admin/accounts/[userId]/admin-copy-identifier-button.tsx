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

const COPIED_FEEDBACK_MS = 1_800;

type AdminCopyIdentifierButtonProps = {
  label: string;
  value: string;
};

/**
 * Copies a technical admin identifier without exposing extra account data.
 *
 * @param props Identifier label and value to copy.
 * @returns Icon button with copied feedback.
 */
export function AdminCopyIdentifierButton({
  label,
  value,
}: AdminCopyIdentifierButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timeoutId = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);

    return () => clearTimeout(timeoutId);
  }, [copied]);

  const copyValue = async () => {
    await navigator.clipboard.writeText(value);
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
              aria-label={copied ? `${label} copié` : `Copier ${label}`}
              onClick={() => {
                void copyValue();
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
