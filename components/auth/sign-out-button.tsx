import type { ReactNode } from 'react';
import { LogOut } from 'lucide-react';

import { signOut } from '@/auth';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';

import { ActionButton } from '../ui/action';
import { Button } from '../ui/button';

type SignOutButtonProps = {
  className?: string | undefined;
  iconStart?: ReactNode | undefined;
  kind?: 'action' | 'minimal';
  label?: string | undefined;
};

/**
 * Ends the current session and sends the user back to the public entry page.
 */
export function SignOutButton({
  className,
  iconStart,
  kind = 'action',
  label = APP_SHELL_COPY.signOut,
}: SignOutButtonProps) {
  return (
    <form
      action={async () => {
        'use server';
        await signOut({ redirectTo: APP_ROUTES.home });
      }}
    >
      {kind === 'minimal' ? (
        <Button type="submit" variant="ghost" className={className}>
          {iconStart ?? <LogOut aria-hidden="true" className="h-4 w-4" />}
          <span>{label}</span>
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
