import { LogOut } from 'lucide-react';

import { signOut } from '@/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

import { ActionButton } from '../ui/action';

type SignOutButtonProps = {
  className?: string | undefined;
};

/**
 * Ends the current session and sends the user back to the public entry page.
 */
export function SignOutButton({ className }: SignOutButtonProps) {
  return (
    <form
      action={async () => {
        'use server';
        await signOut({ redirectTo: APP_ROUTES.home });
      }}
    >
      <ActionButton
        type="submit"
        className={className}
        iconStart={<LogOut aria-hidden="true" className="h-4 w-4" />}
      >
        Se déconnecter
      </ActionButton>
    </form>
  );
}
