import { render, screen } from '@testing-library/react';
import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { AccountDetailHeader } from './account-detail-header';

describe('AccountDetailHeader', () => {
  it('presents an active account identity and its commands once in the responsive header', () => {
    render(
      <AccountDetailHeader
        account={createAccount()}
        actions={<button>Importer</button>}
        helpTrigger={
          <button aria-label="Ouvrir les questions fréquentes">?</button>
        }
        termDepositOverview={null}
      />,
    );

    expect(
      screen.getByRole('link', { name: /retour aux comptes/i }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'PEA principal' }),
    ).toBeVisible();
    expect(screen.getByText('PEA')).toBeVisible();
    expect(screen.getByText('Bourse Direct')).toBeVisible();
    expect(screen.getByText('12/04/2021')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Importer' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ouvrir les questions fréquentes' }),
    ).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Importer' })).toHaveLength(1);

    expect(screen.getByTestId('account-detail-header-actions')).toHaveClass(
      'flex-col',
      'sm:flex-row',
    );
  });

  it('keeps archived status next to the account identity', () => {
    render(
      <AccountDetailHeader
        account={createAccount({ isArchived: true })}
        actions={<button>Restaurer</button>}
        helpTrigger={null}
        termDepositOverview={null}
      />,
    );

    expect(screen.getByText('Compte archivé')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Restaurer' })).toBeVisible();
  });

  it('keeps term-deposit facts in the header flow without displacing the identity', () => {
    render(
      <AccountDetailHeader
        account={createAccount({ kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit })}
        actions={<button>Modifier le compte</button>}
        helpTrigger={null}
        termDepositOverview={<section>Conditions du compte à terme</section>}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'PEA principal' }),
    ).toBeVisible();
    expect(screen.getByText('Conditions du compte à terme')).toBeVisible();
  });
});

function createAccount(
  overrides: Partial<PortfolioAccountDetail> = {},
): PortfolioAccountDetail {
  return {
    currency: 'EUR',
    id: 'account-1',
    institution: 'Bourse Direct',
    isArchived: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    name: 'PEA principal',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    ...overrides,
  } as PortfolioAccountDetail;
}
