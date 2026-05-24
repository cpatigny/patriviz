import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_TAX_EXIT_MODES,
} from '@/lib/constants/portfolio';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import type { AccountTaxAssumptionsCard as AccountTaxAssumptionsCardComponent } from './account-tax-assumptions-card';

jest.mock('../../actions', () => ({
  updatePortfolioAccountTaxAssumptionsAction: jest.fn(),
}));

let AccountTaxAssumptionsCard: typeof AccountTaxAssumptionsCardComponent;

describe('AccountTaxAssumptionsCard', () => {
  beforeAll(async () => {
    ({ AccountTaxAssumptionsCard } =
      await import('./account-tax-assumptions-card'));
  });

  it('renders PER exit mode and contribution assumptions', () => {
    render(
      <AccountTaxAssumptionsCard
        account={{
          ...createAccount(PORTFOLIO_ACCOUNT_KINDS.per),
          perContributionDeductibility:
            PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
          taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
        }}
        readOnly={false}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Paramètres fiscaux du compte' }),
    ).toBeVisible();
    expect(screen.getByText('Mode de sortie')).toBeVisible();
    expect(screen.getByText('Versements PER')).toBeVisible();
    expect(screen.getByText('Sortie en capital')).toBeVisible();
    expect(
      screen.getByText('Versements déduits du revenu imposable'),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toHaveClass(
      'bg-[var(--app-action-primary-surface)]',
    );
    expect(
      screen.getByRole('button', { name: 'Enregistrer' }).querySelector('svg'),
    ).not.toBeNull();
  });

  it('renders PER annuity assumptions only for annuity exits', () => {
    render(
      <AccountTaxAssumptionsCard
        account={{
          ...createAccount(PORTFOLIO_ACCOUNT_KINDS.per),
          perAnnuityStartAge: 64,
          perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
          perContributionDeductibility:
            PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
          taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
        }}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Type de rente PER')).toBeVisible();
    expect(screen.getByText('Rente viagère')).toBeVisible();
    expect(screen.getByText('Age au premier versement')).toBeVisible();
    expect(
      screen.getByRole('textbox', { name: /Age au premier versement/i }),
    ).toHaveValue('64');
  });

  it('renders deducted contribution split only for mixed PER contributions', () => {
    render(
      <AccountTaxAssumptionsCard
        account={{
          ...createAccount(PORTFOLIO_ACCOUNT_KINDS.per),
          perContributionDeductibility:
            PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
          perDeductedContributionShareBps: 6250,
          taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
        }}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Part des versements déduits')).toBeVisible();
    expect(
      screen.getByRole('textbox', { name: /Part des versements déduits/i }),
    ).toHaveValue('62,5');
  });

  it('renders only exit mode assumptions for PEE and disables archived accounts', () => {
    render(
      <AccountTaxAssumptionsCard
        account={{
          ...createAccount(PORTFOLIO_ACCOUNT_KINDS.pee),
          taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
        }}
        readOnly
      />,
    );

    expect(screen.getByText('Mode de sortie')).toBeVisible();
    expect(screen.queryByText('Versements PER')).not.toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: /Mode de sortie/ }),
    ).toBeDisabled();
    expect(screen.getByText('Déblocage standard')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  });

  it('does not render for unsupported account kinds', () => {
    const { container } = render(
      <AccountTaxAssumptionsCard
        account={createAccount(PORTFOLIO_ACCOUNT_KINDS.pea)}
        readOnly={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

function createAccount(kind: PortfolioAccountSummary['kind']) {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind,
    name: 'Compte retraite',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perContributionDeductibility: null,
    perDeductedContributionShareBps: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  } satisfies PortfolioAccountSummary;
}
