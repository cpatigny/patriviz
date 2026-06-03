import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { USER_ROLES } from '@/lib/constants/auth';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import {
  BILLING_PLAN_LABELS,
  BILLING_PLANS,
} from '@/lib/billing/billing-plans';

import { AppUserMenu } from './app-user-menu';

describe('AppUserMenu', () => {
  it('shows the owner role label and support link for owner users', async () => {
    render(
      <AppUserMenu
        billingPlan={BILLING_PLANS.essential}
        isAdmin
        role={USER_ROLES.owner}
        signOutButton={<button type="button">Déconnexion</button>}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Ouvrir le menu utilisateur' }),
    );

    expect(screen.getByText('Propriétaire')).toBeInTheDocument();
    expect(
      screen.getByText(BILLING_PLAN_LABELS[BILLING_PLANS.essential]),
    ).toBeInTheDocument();
    expect(screen.queryByText('Administrateur')).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Support' })).toHaveAttribute(
      'href',
      '/support',
    );
    expect(
      screen.getByRole('menuitem', { name: APP_SHELL_COPY.subscription }),
    ).toHaveAttribute('href', '/settings/billing');
  });
});
