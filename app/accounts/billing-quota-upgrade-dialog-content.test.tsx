import { describe, expect, it } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react';
import type React from 'react';

import { BILLING_PLANS } from '@/lib/billing/billing-plans';
import { Dialog, DialogContent } from '@/components/ui/dialog';

import { BillingQuotaUpgradeDialogContent } from './billing-quota-upgrade-dialog-content';

describe('BillingQuotaUpgradeDialogContent', () => {
  it('shows both paid plans for a free account quota', () => {
    renderUpgradeDialog(BILLING_PLANS.free, 'portfolioAccounts');

    expect(
      screen.getByRole('heading', {
        name: 'Limite de comptes suivis atteinte',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(/ajouter davantage de comptes suivis/i),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL&interval=annual');
    expect(screen.getByText('ou 48 € / an')).toBeVisible();
    expect(screen.getByText('soit 4 € / mois')).toBeVisible();
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO&interval=annual',
    );
    expect(screen.getByText('ou 69 € / an')).toBeVisible();
    expect(screen.getByText('soit 5,75 € / mois')).toBeVisible();
    expect(screen.queryByText(/Économisez/u)).toBeNull();
  });

  it('only shows Pro when an Essential account reaches a quota', () => {
    renderUpgradeDialog(BILLING_PLANS.essential, 'valuations');

    expect(
      screen.queryByRole('link', { name: /Choisir Essentiel/i }),
    ).toBeNull();
    expect(screen.getByRole('link', { name: /Passer à Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO&interval=annual',
    );
    expect(
      screen.getByRole('heading', { name: 'Limite de valorisations atteinte' }),
    ).toBeVisible();
    expect(
      screen.getByText(/limite de valorisations de votre plan Essentiel/i),
    ).toBeVisible();
  });

  it('uses upgrade wording for an Essential portfolio-account quota', () => {
    renderUpgradeDialog(BILLING_PLANS.essential, 'portfolioAccounts');

    expect(
      screen.getByText(/limite de comptes suivis de votre plan Essentiel/i),
    ).toBeVisible();
    expect(screen.getByText(/davantage de comptes suivis/i)).toBeVisible();
    expect(screen.getByRole('link', { name: /Passer à Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO&interval=annual',
    );
    expect(
      screen.queryByRole('link', { name: /Choisir Essentiel/i }),
    ).toBeNull();
  });

  it('keeps initial-choice wording for free valuation and import limits', () => {
    renderUpgradeDialog(BILLING_PLANS.free, 'valuations');

    expect(
      screen.getByText(/limite de valorisations de votre plan gratuit/i),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toBeVisible();
  });

  it('keeps initial-choice wording for free import limits', () => {
    renderUpgradeDialog(BILLING_PLANS.free, 'portfolioImports');

    expect(screen.getByText(/L’import CSV est inclus/i)).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toBeVisible();
  });

  it('shows both paid plans for free support and operation limits', () => {
    renderUpgradeDialog(BILLING_PLANS.free, 'positions');

    expect(
      screen.getByRole('heading', { name: 'Limite de supports atteinte' }),
    ).toBeVisible();
    expect(screen.getByText(/plan gratuit/i)).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toBeVisible();

    cleanup();
    renderUpgradeDialog(BILLING_PLANS.free, 'transactions');

    expect(
      screen.getByRole('heading', { name: 'Limite d’opérations atteinte' }),
    ).toBeVisible();
    expect(screen.getByText(/continuer à enrichir/i)).toBeVisible();
  });

  it('shows both paid plans for free fiscal history and fiscal import limits', () => {
    renderUpgradeDialog(BILLING_PLANS.free, 'taxHistoryEntries');

    expect(
      screen.getByRole('heading', {
        name: 'Limite de données fiscales atteinte',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /limite de données fiscales manuelles de votre plan gratuit/i,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/1\s?000 données fiscales manuelles/u),
    ).toBeVisible();
    expect(
      screen.getByText(/5\s?000 données fiscales manuelles/u),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toBeVisible();

    cleanup();
    renderUpgradeDialog(BILLING_PLANS.free, 'taxImports');

    expect(
      screen.getByRole('heading', { name: 'Importer un CSV fiscal' }),
    ).toBeVisible();
    expect(screen.getByText(/CSV fiscal est inclus/i)).toBeVisible();
  });

  it('uses support fallback copy for unexpected Essential limits', () => {
    renderUpgradeDialog(BILLING_PLANS.essential, 'positions');

    expect(
      screen.queryByRole('link', { name: /Choisir Essentiel/i }),
    ).toBeNull();
    expect(screen.getByRole('link', { name: /Passer à Pro/i })).toBeVisible();
    expect(
      screen.getByText(/Cette limite ne devrait pas être atteinte/i),
    ).toBeVisible();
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
