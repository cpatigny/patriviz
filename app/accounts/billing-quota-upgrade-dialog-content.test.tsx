import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

import { BILLING_PLANS } from '@/lib/billing/billing-plans';
import { Dialog, DialogContent } from '@/components/ui/dialog';

import { BillingQuotaUpgradeDialogContent } from './billing-quota-upgrade-dialog-content';

describe('BillingQuotaUpgradeDialogContent', () => {
  it('shows both paid plans for a free account quota', () => {
    renderUpgradeDialog(BILLING_PLANS.free, 'portfolioAccounts');

    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL');
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO',
    );
  });

  it('only shows Pro when an Essential account reaches a quota', () => {
    renderUpgradeDialog(BILLING_PLANS.essential, 'valuations');

    expect(
      screen.queryByRole('link', { name: /Choisir Essentiel/i }),
    ).toBeNull();
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO',
    );
    expect(screen.getByText(/Votre plan Essentiel a atteint/i)).toBeVisible();
  });
});

function renderUpgradeDialog(
  currentPlan: (typeof BILLING_PLANS)[keyof typeof BILLING_PLANS],
  reason: React.ComponentProps<
    typeof BillingQuotaUpgradeDialogContent
  >['reason'],
) {
  render(
    <Dialog open>
      <DialogContent>
        <BillingQuotaUpgradeDialogContent
          currentPlan={currentPlan}
          reason={reason}
        />
      </DialogContent>
    </Dialog>,
  );
}
