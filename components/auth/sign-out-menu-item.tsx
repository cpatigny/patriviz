'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { signOut } from 'next-auth/react';

import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';

/**
 * Client-side sign-out control for dropdown menus where closing/unmounting the
 * menu can race with native server-action form submission.
 */
export function SignOutMenuItem() {
  const [isSigningOut, setIsSigningOut] = useState(false);

  return (
    <DropdownMenuItem
      closeOnClick={false}
      disabled={isSigningOut}
      nativeButton
      render={<button type="button" />}
      className="w-full"
      onClick={() => {
        setIsSigningOut(true);
        void signOut({ redirectTo: APP_ROUTES.home });
      }}
    >
      <LogOut aria-hidden="true" className="h-4 w-4" />
      <span>{APP_SHELL_COPY.signOut}</span>
    </DropdownMenuItem>
  );
}
