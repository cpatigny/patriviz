'use client';

import { LogOut } from 'lucide-react';
import { signOut } from 'next-auth/react';

import { Button } from '@/components/ui/button';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';

type SignOutClientButtonProps = {
  className?: string | undefined;
};

/**
 * Client-side sign-out button for menus rendered from public server pages.
 *
 * @param className Optional button classes.
 * @returns A button that ends the current Auth.js session on click.
 */
export function SignOutClientButton({ className }: SignOutClientButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      className={className}
      onClick={() => {
        void signOut({ redirectTo: APP_ROUTES.home });
      }}
    >
      <LogOut aria-hidden="true" className="h-4 w-4" />
      <span>{APP_SHELL_COPY.signOut}</span>
    </Button>
  );
}
