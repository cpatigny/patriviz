import type { ReactNode } from 'react';
import { LogOut } from 'lucide-react';

import { APP_SHELL_COPY } from '@/lib/constants/navigation';

import { ActionButton } from '../ui/action';
import { Button } from '../ui/button';
import { signOutAction } from './sign-out-actions';

type SignOutButtonProps = {
  className?: string | undefined;
  iconStart?: ReactNode | undefined;
  iconOnly?: boolean | undefined;
  kind?: 'action' | 'minimal';
  label?: string | undefined;
};

/**
 * Ends the current session and sends the user back to the public entry page.
 */
export function SignOutButton({
  className,
  iconStart,
  iconOnly = false,
  kind = 'action',
  label = APP_SHELL_COPY.signOut,
}: SignOutButtonProps) {
  return (
    <form action={signOutAction}>
      {kind === 'minimal' ? (
        <Button
          aria-label={iconOnly ? label : undefined}
          title={iconOnly ? label : undefined}
          type="submit"
          variant="ghost"
          className={className}
        >
          {iconStart ?? <LogOut aria-hidden="true" className="h-4 w-4" />}
          <span className={iconOnly ? 'sr-only' : undefined}>{label}</span>
        </Button>
      ) : (
        <ActionButton
          type="submit"
          className={className}
          iconStart={
            iconStart ?? <LogOut aria-hidden="true" className="h-4 w-4" />
          }
        >
          {label}
        </ActionButton>
      )}
    </form>
  );
}
