import { beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
  PortfolioPositionLatestValuationSummary,
} from '@/lib/types/portfolio';
import { mockResizeObserver } from '@/tests/support/dom';

import { PositionsSection } from './positions-section';
import {
  loadPortfolioPositionAnalysisAction,
  type PortfolioPositionAnalysisActionResult,
} from '../_actions/position-analysis-actions';

jest.mock('../_actions/position-analysis-actions', () => ({
  loadPortfolioPositionAnalysisAction: jest.fn(),
}));

const mockLoadPortfolioPositionAnalysisAction =
  loadPortfolioPositionAnalysisAction as jest.MockedFunction<
    (input: {
      accountId: string;
      positionId: string;
    }) => Promise<PortfolioPositionAnalysisActionResult>
  >;

jest.mock('./add-portfolio-position-dialog', () => ({
  AddPortfolioPositionDialog: ({ accountKind }: { accountKind: string }) => (
    <button>
      {accountKind === 'CRYPTO' ? 'Ajouter un actif' : 'Ajouter un support'}
    </button>
  ),
}));
jest.mock('./archive-portfolio-position-button', () => ({
  ArchivePortfolioPositionButton: () => <button>Archiver</button>,
}));
jest.mock('./portfolio-import-dialog', () => ({
  PortfolioImportDialog: ({ triggerLabel = 'Importer' }) => (
    <button>{triggerLabel}</button>
  ),
}));
jest.mock('./portfolio-position-row-actions', () => ({
  PortfolioPositionRowActions: () => <button>Actions</button>,
}));

describe('PositionsSection', () => {
  it('groups help behind one disclosure while keeping both explanations accessible', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[positionFixture]}
      />,
    );
    expect(
      screen.getByRole('button', {
        name: 'Comprendre les supports',
        hidden: true,
      }),
    ).not.toBeVisible();
    expect(
      screen.getByRole('button', {
        name: 'Comprendre les indicateurs',
        hidden: true,
      }),
    ).not.toBeVisible();
    fireEvent.click(screen.getByText('Aide sur les supports'));
    expect(
      screen.getByRole('button', { name: 'Comprendre les supports' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Comprendre les indicateurs' }),
    ).toBeVisible();
  });
  beforeAll(() => {
    mockResizeObserver();
    Element.prototype.getAnimations = jest.fn(() => []);
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn((query: string) => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
      })),
    });
  });

  beforeEach(() => {
    mockLoadPortfolioPositionAnalysisAction.mockReset();
  });

  it('uses full-width mobile actions and hides indicator help when active positions are empty', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[]}
      />,
    );

    const importButton = screen.getByRole('button', {
      name: 'Importer des supports',
    });

    expect(importButton.parentElement).toHaveClass('w-full');
    expect(importButton.parentElement).toHaveClass('flex-col');
    expect(
      screen.queryByRole('button', { name: 'Comprendre les indicateurs' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Aide sur les supports'));
    expect(
      screen.getByRole('button', { name: 'Comprendre les supports' }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Comprendre les supports' }),
    );
    expect(screen.getByTestId('account-faq-active-topic')).toHaveTextContent(
      'Supports',
    );
    expect(
      screen.getByRole('button', {
        name: 'À quoi sert une position initiale ?',
      }),
    ).toBeVisible();
  });

  it('keeps populated position registers tokenized across desktop and phone layouts', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[positionFixture]}
      />,
    );

    expect(screen.getByRole('table')).toBeVisible();
    expect(
      screen.getByRole('heading', { name: positionFixture.label }),
    ).toHaveClass('text-foreground');
    const mobileAction = screen
      .getAllByRole('button', { name: 'Actions' })
      .find((action) => action.closest('div[class*="min-[75rem]:hidden"]'));

    expect(mobileAction?.closest('.rounded-xl')).toHaveClass(
      'border',
      'border-border',
      'bg-card',
    );
  });

  it('uses asset wording for an empty crypto account', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[]}
      />,
    );

    expect(screen.getByText('Aucun actif suivi pour le moment')).toBeVisible();
    expect(
      screen.getByText(
        'Ajoutez un premier actif pour commencer à suivre le contenu de ce compte crypto.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Importer des actifs' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un actif' }),
    ).toBeVisible();
    expect(
      screen.queryByText('Aucun support suivi pour le moment'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Importer des supports' }),
    ).not.toBeInTheDocument();
  });

  it('uses value wording for an empty term-deposit tracking unit', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.termDeposit}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[]}
      />,
    );

    expect(screen.getByText('Aucune valeur configurée')).toBeVisible();
    expect(screen.queryByText('Aucun solde configuré')).not.toBeInTheDocument();
  });

  it('suggests archiving active positions sold or cleared through history', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          positionFixture,
          {
            ...positionFixture,
            hasHoldingHistory: true,
            holdingValue: '0.00000000',
            id: 'position-sold',
            label: 'Air Liquide',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('keeps sold-position archive guidance while the account is onboarding', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        isAccountOnboarding
        latestPositionValuations={new Map()}
        positions={[
          positionFixture,
          {
            ...positionFixture,
            hasHoldingHistory: true,
            holdingValue: '0.00000000',
            id: 'position-onboarding-zero',
            label: 'Historique à compléter',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/commencer le suivi de ce support/),
    ).not.toBeInTheDocument();
  });

  it('points onboarding zero holdings with valuation history to a missing holding operation', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        isAccountOnboarding
        latestPositionValuations={
          new Map([
            [
              'position-valued-zero',
              createLatestValuation('position-valued-zero'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingValue: '0.00000000',
            id: 'position-valued-zero',
            label: 'Support valorisé',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(/Une valorisation est déjà enregistrée/).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/commencer le suivi de ce support/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Ce support a une valorisation/),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Archivez-le/)).not.toBeInTheDocument();
  });

  it('shows a muted setup hint for zero holdings without transaction history while onboarding', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        isAccountOnboarding
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: false,
            hasLinkedHistory: false,
            holdingValue: '0.00000000',
            id: 'position-empty-zero',
            label: 'Support à démarrer',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(/commencer le suivi de ce support/).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/Archivez-le/)).not.toBeInTheDocument();
  });

  it('keeps setup guidance for a new support after account onboarding is complete', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: false,
            hasLinkedHistory: false,
            holdingValue: '0.00000000',
            id: 'position-new-after-onboarding',
            label: 'Nouveau support',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(/commencer le suivi de ce support/).length,
    ).toBeGreaterThan(0);
  });

  it('keeps setup guidance after a support investment until a valuation is added', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            hasHoldingHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '500.00',
            id: 'position-invested-no-valuation',
            label: 'Fonds euros',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Montant investi enregistré. Ajoutez maintenant une valorisation pour afficher ce support dans le patrimoine et les analyses.',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/commencer le suivi de ce support/),
    ).not.toBeInTheDocument();
  });

  it('keeps setup guidance after an asset holding until a valuation is added', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
            hasHoldingHistory: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '1.00000000',
            id: 'position-asset-no-valuation',
            label: 'Bitcoin',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Détention enregistrée. Ajoutez maintenant une valorisation pour afficher cet actif dans le patrimoine et les analyses.',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('hides setup guidance once a held position has a valuation', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-held-valued',
              createLatestValuation('position-held-valued'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '4.00000000',
            id: 'position-held-valued',
            label: 'Support complet',
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(/Ajoutez maintenant une valorisation/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/commencer le suivi de ce support/),
    ).not.toBeInTheDocument();
  });

  it('shows valuation guidance when a holding changed after the latest valuation', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-held-stale-valuation',
              createLatestValuation('position-held-stale-valuation'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: true,
            holdingChangeAfterLatestValuation: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '4.00000000',
            id: 'position-held-stale-valuation',
            label: 'Support à actualiser',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Opération enregistrée depuis la dernière valorisation. Ajoutez une nouvelle valorisation pour mettre à jour ce support dans le patrimoine et les analyses.',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/commencer le suivi de ce support/),
    ).not.toBeInTheDocument();
  });

  it('hides stale valuation guidance when local valuation is newer than the latest holding change', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-locally-valued-after-holding',
              {
                ...createLatestValuation(
                  'position-locally-valued-after-holding',
                ),
                valuedAt: new Date('2026-07-10T00:00:00.000Z'),
              },
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: true,
            holdingChangeAfterLatestValuation: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '4.00000000',
            id: 'position-locally-valued-after-holding',
            label: 'Support actualisé localement',
            latestHoldingTransactionAt: new Date('2026-07-08T00:00:00.000Z'),
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(
        /Opération enregistrée depuis la dernière valorisation/,
      ),
    ).not.toBeInTheDocument();
  });

  it('respects an exact split that does not invalidate an older valuation', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-exact-split',
              {
                ...createLatestValuation('position-exact-split'),
                valuedAt: new Date('2026-07-01T00:00:00.000Z'),
              },
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: true,
            holdingChangeAfterLatestValuation: false,
            holdingMetric: 'QUANTITY',
            holdingValue: '8.00000000',
            id: 'position-exact-split',
            label: 'Support fractionné',
            latestHoldingTransactionAt: new Date('2026-07-08T00:00:00.000Z'),
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(
        /Opération enregistrée depuis la dernière valorisation/,
      ),
    ).not.toBeInTheDocument();
  });

  it('shows asset valuation guidance when an asset holding changed after the latest valuation', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'asset-held-stale-valuation',
              createLatestValuation('asset-held-stale-valuation'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
            hasHoldingHistory: true,
            holdingChangeAfterLatestValuation: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '1.00000000',
            id: 'asset-held-stale-valuation',
            label: 'Bitcoin',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Opération enregistrée depuis la dernière valorisation. Ajoutez une nouvelle valorisation pour mettre à jour cet actif dans le patrimoine et les analyses.',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('does not show setup guidance for valuation-only history after onboarding', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-valuation-only-after-onboarding',
              createLatestValuation('position-valuation-only-after-onboarding'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingValue: '0.00000000',
            id: 'position-valuation-only-after-onboarding',
            label: 'Valorisation seule',
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(/commencer le suivi de ce support/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Ajoutez maintenant une valorisation/),
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByText(
        'Ce support a une valorisation, mais aucune détention enregistrée. Ajoutez un achat ou une position initiale pour suivre la quantité détenue et le montant investi.',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('shows an info hint when a valuation predates the first known buy', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        isAccountOnboarding
        latestPositionValuations={
          new Map([
            [
              'position-valued-before-buy',
              createLatestValuation('position-valued-before-buy'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            holdingMetric: 'AMOUNT',
            holdingValue: '500.00',
            id: 'position-valued-before-buy',
            label: 'Fonds euros',
            valuationBeforeFirstHoldingTransaction: true,
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Une valorisation existe avant le premier achat enregistré pour ce support. Vérifiez les dates ou ajoutez l’achat manquant.',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('prioritizes chronology guidance over stale valuation guidance', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        isAccountOnboarding
        latestPositionValuations={
          new Map([
            [
              'position-chronology-and-stale-valuation',
              createLatestValuation('position-chronology-and-stale-valuation'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            hasHoldingHistory: true,
            holdingChangeAfterLatestValuation: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '500.00',
            id: 'position-chronology-and-stale-valuation',
            label: 'Fonds euros',
            valuationBeforeFirstHoldingTransaction: true,
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Une valorisation existe avant le premier achat enregistré pour ce support. Vérifiez les dates ou ajoutez l’achat manquant.',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(
        /Opération enregistrée depuis la dernière valorisation/,
      ),
    ).not.toBeInTheDocument();
  });

  it('does not show chronology hint when valuation exists without any buy', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        isAccountOnboarding
        latestPositionValuations={
          new Map([
            [
              'position-valuation-only',
              createLatestValuation('position-valuation-only'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            hasHoldingHistory: false,
            holdingMetric: 'AMOUNT',
            holdingValue: '0.00',
            id: 'position-valuation-only',
            label: 'Fonds euros',
            valuationBeforeFirstHoldingTransaction: true,
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(/Une valorisation est déjà enregistrée/).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/Une valorisation existe avant le premier achat/),
    ).not.toBeInTheDocument();
  });

  it('explains zero holdings with valuation history but no holding operation', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingValue: '0.00000000',
            id: 'position-valuation-only',
            label: 'Historique à compléter',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Ce support a une valorisation, mais aucune détention enregistrée. Ajoutez un achat ou une position initiale pour suivre la quantité détenue et le montant investi.',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
  });

  it('points funded valuation-only positions to an historical buy', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        hasFundingTransaction
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingValue: '0.00000000',
            id: 'position-funded-valuation-only',
            label: 'Historique à compléter',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Ce support a une valorisation, mais aucune détention enregistrée. Ajoutez un achat historique pour suivre la quantité détenue et le montant investi.',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(
        'Ce support a une valorisation, mais aucune détention enregistrée. Ajoutez un achat ou une position initiale pour suivre la quantité détenue et le montant investi.',
      ),
    ).not.toBeInTheDocument();
  });

  it('does not suggest archiving positions without operation history', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            hasHoldingHistory: false,
            hasLinkedHistory: false,
            holdingValue: '0.00000000',
            id: 'position-scripted',
            label: 'Scripted position',
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
  });

  it('shows type-specific metadata for French portfolio instruments', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: 'SCPI',
            holdingMetric: 'AMOUNT',
            holdingValue: '5000.00',
            label: 'SCPI Corum Origin',
            scpiSharePrice: '1135.00',
            scpiWithdrawalPrice: '1021.50',
          },
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Souscription');
    expect(document.body).toHaveTextContent('1 135,00 €');
    expect(document.body).toHaveTextContent('Retrait');
    expect(document.body).toHaveTextContent('1 021,50 €');
    expect(document.body).toHaveTextContent('5 000,00 €');
  });

  it('shows labeled metadata for asset-family specific fields', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
            bondCouponRate: '2.4500',
            bondIssuer: 'État français',
            bondMaturityDate: new Date('2034-05-25T00:00:00.000Z'),
            bondNominalValue: '1000.00',
            id: 'position-bond',
            label: 'OAT 2034',
            symbol: null,
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
            cryptoCustody: 'Ledger',
            cryptoNetwork: 'Bitcoin',
            id: 'position-crypto',
            label: 'Bitcoin',
            symbol: 'BTC',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
            fundProvider: 'Amundi',
            fundShareClass: 'Part C',
            holdingMetric: 'AMOUNT',
            holdingValue: '12000.00',
            id: 'position-fund',
            label: 'Amundi Obligations',
            symbol: null,
          },
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Émetteur');
    expect(document.body).toHaveTextContent('État français');
    expect(document.body).toHaveTextContent('Nominal');
    expect(document.body).toHaveTextContent('1 000,00 €');
    expect(document.body).toHaveTextContent('Coupon');
    expect(document.body).toHaveTextContent('2,45 %');
    expect(document.body).toHaveTextContent('Échéance');
    expect(document.body).toHaveTextContent('25/05/2034');
    expect(document.body).toHaveTextContent('Réseau');
    expect(document.body).toHaveTextContent('Bitcoin');
    expect(document.body).toHaveTextContent('Plateforme');
    expect(document.body).toHaveTextContent('Ledger');
    expect(document.body).toHaveTextContent('Société de gestion');
    expect(document.body).toHaveTextContent('Amundi');
    expect(document.body).toHaveTextContent('Classe / support');
    expect(document.body).toHaveTextContent('Part C');
    expect(document.body).toHaveTextContent('10 obligations');
    expect(document.body).toHaveTextContent('10 BTC');
    expect(document.body).toHaveTextContent('12 000,00 € investis');
  });

  it('labels followed values by tracking mode without confusing invested amount and latest valuation', async () => {
    const latestPositionValuations = new Map([
      [
        'position-stock',
        {
          portfolioPositionId: 'position-stock',
          value: '6600.00',
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        },
      ],
    ]);

    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={latestPositionValuations}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
            holdingValue: '51.00000000',
            id: 'position-stock',
            label: 'Air Liquide',
            symbol: 'AI',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.fcp,
            holdingMetric: 'AMOUNT',
            holdingValue: '3400.00',
            id: 'position-fcp',
            label: 'FCP Europe',
            symbol: null,
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
            holdingMetric: 'AMOUNT',
            holdingValue: '800.00',
            id: 'position-cash',
            label: 'Poche espèces',
            symbol: null,
          },
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Quantité / investi');
    expect(document.body).toHaveTextContent('Valorisé');
    expect(
      screen.getAllByRole('button', {
        name: 'Aide : Quantité / investi',
      }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', {
        name: 'Aide : Valorisé',
      }).length,
    ).toBeGreaterThan(0);
    const followedHelpButton = screen.getAllByRole('button', {
      name: 'Aide : Quantité / investi',
    })[0];

    if (!followedHelpButton) {
      throw new Error('Missing mobile followed value helper button.');
    }

    fireEvent.click(followedHelpButton);
    expect(
      await screen.findByText(
        'Quantité détenue pour les titres et cryptos, montant investi pour les supports suivis en euros.',
      ),
    ).toBeInTheDocument();
    const valuedHelpButton = screen.getAllByRole('button', {
      name: 'Aide : Valorisé',
    })[0];

    if (!valuedHelpButton) {
      throw new Error('Missing mobile valued value helper button.');
    }

    fireEvent.click(valuedHelpButton);
    expect(
      await screen.findByText(
        'Dernière valeur saisie manuellement pour ce support.',
      ),
    ).toBeInTheDocument();
    expect(document.body).toHaveTextContent('51 titres');
    expect(document.body).toHaveTextContent('6 600,00 €');
    expect(document.body).toHaveTextContent('02/05/2026');
    expect(document.body).toHaveTextContent('3 400,00 € investis');
    expect(document.body).toHaveTextContent('800,00 €');
  });

  it('shows allocation, PRU, TWR, and TRI metrics when they are calculable', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-stock',
              {
                portfolioPositionId: 'position-stock',
                value: '2500.00',
                valuedAt: new Date('2026-05-02T00:00:00.000Z'),
              },
            ],
          ])
        }
        positionMetrics={
          new Map([
            [
              'position-stock',
              {
                averageCost: 150,
                estimatedNetUnrealizedGainLossAmount: 1050,
                internalRateOfReturn: 0.1,
                internalRateOfReturnOneYear: 0.12,
                internalRateOfReturnOneYearStatus: 'available',
                internalRateOfReturnStatus: 'available',
                portfolioPositionId: 'position-stock',
                timeWeightedReturn: 0.4,
                unrealizedGainLossAmount: 1500,
                unrealizedGainLossRate: 1.5,
                weight: 0.25,
              },
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            id: 'position-stock',
            label: 'Air Liquide',
          },
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Poids');
    expect(document.body).toHaveTextContent('PRU');
    expect(document.body).toHaveTextContent('TWR');
    expect(document.body).toHaveTextContent('TRI annualisé');
    expect(
      screen.getAllByRole('button', { name: 'Aide : Poids' }).length,
    ).toBeGreaterThan(0);
    expect(document.body).toHaveTextContent('25 %');
    expect(document.body).toHaveTextContent('150,00 €');
    expect(document.body).toHaveTextContent('+40 %');
    expect(document.body).toHaveTextContent('+10 %');
    expect(document.body).toHaveTextContent('Plus-value latente');
    expect(document.body).toHaveTextContent('Brut');
    expect(document.body).toHaveTextContent('Net estimé');
    expect(document.body).toHaveTextContent('+1 500,00 €');
    expect(document.body).toHaveTextContent('+1 050,00 €');
    expect(document.body).toHaveTextContent('Depuis le début');
    expect(document.body).toHaveTextContent('12 derniers mois');
    expect(document.body).toHaveTextContent('+12 %');
    expect(document.body).toHaveTextContent('+150 %');
    expect(
      screen.getByRole('cell', {
        name: (name) =>
          normalizeRenderedText(name).includes('2 500,00 € 02/05/2026'),
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Détails' }));
    const detailsRow = screen.getByRole('row', {
      name: /Détention.*Indicateurs/i,
    });
    expect(detailsRow).toHaveTextContent('10 titres');
    expect(detailsRow).toHaveTextContent('Poids');
    expect(detailsRow).toHaveTextContent("Voir l'analyse");
  });

  it('keeps desktop details mounted while collapsing them', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[positionFixture]}
      />,
    );

    const detailsButton = screen.getByRole('button', { name: 'Détails' });
    const detailsPanel = document.getElementById(
      `position-details-${positionFixture.id}`,
    );

    expect(detailsPanel).not.toBeNull();

    if (!detailsPanel) {
      throw new Error('Expected the desktop details panel to be rendered.');
    }

    expect(
      screen.queryByRole('row', { name: /Détention.*Indicateurs/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(detailsButton);

    expect(detailsButton).toHaveAttribute('aria-expanded', 'true');
    expect(detailsPanel).toHaveAttribute('aria-hidden', 'false');
    expect(
      screen.getByRole('row', { name: /Détention.*Indicateurs/i }),
    ).toBeInTheDocument();
    expect(detailsPanel).toHaveTextContent('Informations');

    fireEvent.click(detailsButton);

    expect(detailsButton).toHaveAttribute('aria-expanded', 'false');
    expect(detailsPanel).toHaveAttribute('aria-hidden', 'true');
    expect(
      screen.queryByRole('row', { name: /Détention.*Indicateurs/i }),
    ).not.toBeInTheDocument();
    expect(detailsPanel).toHaveTextContent('Informations');
  });

  it('groups desktop position columns around identity, holding, valuation, and performance', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            id: 'position-stock',
            label: 'Air Liquide',
          },
        ]}
      />,
    );

    const desktopColumnLabels = screen
      .getAllByRole('columnheader')
      .map((header) => header.textContent?.trim())
      .filter(Boolean);

    expect(desktopColumnLabels).toEqual([
      'Support',
      'Valorisation',
      'Plus-value latente',
      'Performance',
      'Actions',
    ]);
    expect(
      screen
        .getAllByRole('columnheader')
        .find((header) => header.textContent?.trim() === 'Plus-value latente'),
    ).toHaveClass('w-[25%]');
    expect(desktopColumnLabels).not.toContain('Symbole');
    expect(desktopColumnLabels).not.toContain('ISIN');
  });

  it('opens annual performance for one position from the graph action', async () => {
    const transactions = [
      createTransaction({
        amount: '1000.00',
        executedAt: new Date('2025-06-30T00:00:00.000Z'),
        id: 'buy-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: positionFixture.id,
      }),
    ];
    const valuationSnapshots = [
      createValuationSnapshot({
        id: 'snapshot-start',
        portfolioPositionId: positionFixture.id,
        value: '10000.00',
        valuedAt: new Date('2025-01-01T00:00:00.000Z'),
      }),
      createValuationSnapshot({
        id: 'snapshot-end',
        portfolioPositionId: positionFixture.id,
        value: '12760.00',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
      }),
    ];

    mockLoadPortfolioPositionAnalysisAction.mockResolvedValue({
      rows: [
        {
          endValue: '12760.00',
          endValuedAt: new Date('2025-12-31T00:00:00.000Z'),
          gainLossAmount: '1760.00',
          label: '2025',
          method: 'MODIFIED_DIETZ',
          netCashContributionsAmount: '0.00',
          performanceNeutralizedFlowsAmount: '1000.00',
          performanceRate: 0.168,
          startValue: '10000.00',
          startValuedAt: new Date('2025-01-01T00:00:00.000Z'),
          status: 'complete',
          usesCarriedEndValue: false,
          usesCarriedStartValue: false,
          year: 2025,
        },
      ],
      status: 'success',
      transactions,
      valuationSnapshots,
    });

    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[positionFixture]}
      />,
    );

    const [performanceTrigger] = screen.getAllByRole('button', {
      name: 'Analyse de Amundi MSCI World',
    });

    expect(performanceTrigger).toBeDefined();
    fireEvent.click(performanceTrigger!);

    await waitFor(() => {
      expect(mockLoadPortfolioPositionAnalysisAction).toHaveBeenCalledWith({
        accountId: 'account-1',
        positionId: positionFixture.id,
      });
    });
    expect(
      await screen.findAllByRole('heading', { name: 'Amundi MSCI World' }),
    ).toHaveLength(1);
    expect(document.body).toHaveTextContent(
      'Valorisation, capital net investi et performance annuelle de cette ligne.',
    );
    expect(
      screen.getByRole('heading', { name: 'Synthèse par année' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Gain/perte vs performance'),
    ).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole('button', { name: '1A' })
        .every((button) => button.getAttribute('aria-pressed') === 'true'),
    ).toBe(true);
    expect(document.body).toHaveTextContent('Amundi MSCI World');
    expect(document.body).toHaveTextContent('+1 760,00 €');
    expect(document.body).toHaveTextContent('+16,8 %');
  }, 15_000);

  it('opens detailed explanations for technical position indicators', async () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            id: 'position-stock',
            label: 'Air Liquide',
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByText('Aide sur les supports'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Comprendre les indicateurs' }),
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Comprendre les indicateurs',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /comparez les supports avec le TWR, regardez votre expérience personnelle avec le TRI/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Prix de revient unitaire')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /PRU/i }));
    expect(
      screen.getByText(/10 titres à 100 € puis 10 titres à 200 €/i),
    ).toBeInTheDocument();
  });

  it('opens the indicator drawer from technical metric labels', async () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-stock',
              {
                portfolioPositionId: 'position-stock',
                value: '2500.00',
                valuedAt: new Date('2026-05-02T00:00:00.000Z'),
              },
            ],
          ])
        }
        positionMetrics={
          new Map([
            [
              'position-stock',
              {
                averageCost: 150,
                estimatedNetUnrealizedGainLossAmount: null,
                internalRateOfReturn: 0.1,
                internalRateOfReturnOneYear: null,
                internalRateOfReturnOneYearStatus: 'not_calculable',
                internalRateOfReturnStatus: 'available',
                portfolioPositionId: 'position-stock',
                timeWeightedReturn: 0.4,
                unrealizedGainLossAmount: null,
                unrealizedGainLossRate: null,
                weight: 1,
              },
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            id: 'position-stock',
            label: 'Air Liquide',
          },
        ]}
      />,
    );

    const pruHelpButton = screen.getAllByRole('button', {
      name: 'Aide : PRU',
    })[0];

    if (!pruHelpButton) {
      throw new Error('Missing PRU indicator help button.');
    }

    fireEvent.click(pruHelpButton);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Voir le détail' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Comprendre PRU' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Prix de revient unitaire')).toBeInTheDocument();
    expect(
      screen.getByText(/10 titres à 100 € puis 10 titres à 200 €/i),
    ).toBeInTheDocument();
  });

  it('keeps advanced metrics empty when the position data is insufficient', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positionMetrics={
          new Map([
            [
              'position-stock',
              {
                averageCost: null,
                estimatedNetUnrealizedGainLossAmount: null,
                internalRateOfReturn: null,
                internalRateOfReturnOneYear: null,
                internalRateOfReturnOneYearStatus: 'not_calculable',
                internalRateOfReturnStatus: 'not_calculable',
                portfolioPositionId: 'position-stock',
                timeWeightedReturn: null,
                unrealizedGainLossAmount: null,
                unrealizedGainLossRate: null,
                weight: null,
              },
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            id: 'position-stock',
            label: 'Air Liquide',
          },
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('PRU');
    expect(document.body).toHaveTextContent('—');
  });

  it('hides short-history TRI and shows high annualized TRI values after one year', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positionMetrics={
          new Map([
            [
              'position-short',
              {
                averageCost: null,
                estimatedNetUnrealizedGainLossAmount: null,
                internalRateOfReturn: null,
                internalRateOfReturnOneYear: null,
                internalRateOfReturnOneYearStatus: 'not_calculable',
                internalRateOfReturnStatus: 'short_history',
                portfolioPositionId: 'position-short',
                timeWeightedReturn: 0.1,
                unrealizedGainLossAmount: null,
                unrealizedGainLossRate: null,
                weight: null,
              },
            ],
            [
              'position-high',
              {
                averageCost: null,
                estimatedNetUnrealizedGainLossAmount: null,
                internalRateOfReturn: 3.5,
                internalRateOfReturnOneYear: 2.2,
                internalRateOfReturnOneYearStatus: 'available',
                internalRateOfReturnStatus: 'available',
                portfolioPositionId: 'position-high',
                timeWeightedReturn: 0.2,
                unrealizedGainLossAmount: null,
                unrealizedGainLossRate: null,
                weight: null,
              },
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            id: 'position-short',
            label: 'Historique court',
          },
          {
            ...positionFixture,
            id: 'position-high',
            label: 'TRI élevé',
          },
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('TRI annualisé');
    expect(document.body).toHaveTextContent('+350 %');
    expect(document.body).toHaveTextContent('+220 %');
    expect(
      screen.getByRole('row', {
        name: (name) =>
          normalizeRenderedText(name).includes('Historique court') &&
          normalizeRenderedText(name).includes('TRI annualisé —'),
      }),
    ).toBeInTheDocument();
  });

  it('groups followed positions by practical asset family', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
            id: 'position-stock',
            label: 'Air Liquide',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
            holdingMetric: 'AMOUNT',
            holdingValue: '12000.00',
            id: 'position-opcvm',
            label: 'Moneta Multi Caps',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
            holdingMetric: 'AMOUNT',
            holdingValue: '5000.00',
            id: 'position-scpi',
            label: 'Corum Origin',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
            id: 'position-bond',
            label: 'OAT 2034',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
            id: 'position-crypto',
            label: 'Bitcoin',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
            holdingMetric: 'AMOUNT',
            holdingValue: '1500.00',
            id: 'position-cash',
            label: 'Liquidités CTO',
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('region', { name: 'Titres cotés' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Fonds et supports' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Immobilier papier' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Obligations' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Crypto-actifs' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Autres et liquidités' }),
    ).toBeInTheDocument();
  });

  it('places manual position creation in the positions section header', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[positionFixture]}
      />,
    );

    const addButton = screen.getByRole('button', {
      name: 'Ajouter un support',
    });
    const sectionHeading = screen.getByRole('heading', {
      name: 'Supports suivis',
    });
    expect(screen.getAllByText('1 support')).toHaveLength(1);
    const categoryLabel = screen.getByText(/Titres cot/);
    const table = screen.getByRole('table');

    expect(
      sectionHeading.compareDocumentPosition(addButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      addButton.compareDocumentPosition(categoryLabel) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(categoryLabel).toBeVisible();
    expect(
      addButton.compareDocumentPosition(table) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('uses support wording for amount-based wrappers', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            holdingMetric: 'AMOUNT',
            holdingValue: '12000.00',
            id: 'support-euro',
            label: 'Fonds euro',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('tab', { name: /Supports 1/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Supports suivis' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('1 support').length).toBeGreaterThan(0);
    expect(document.body).toHaveTextContent('Détails du support');
  });

  it('does not mention liquidity groups for amount-based wrappers', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.other,
            holdingMetric: 'AMOUNT',
            holdingValue: '12000.00',
            id: 'support-other',
            label: 'Support atypique',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('region', { name: 'Autres supports' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Supports atypiques suivis dans ce compte.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Autres et liquidités' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Liquidités manuelles et supports atypiques.'),
    ).not.toBeInTheDocument();
  });

  it('does not warn when an amount-based support is tracked from its current value only', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '0.00',
            id: 'support-euro',
            label: 'Fonds euro',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(/Ce support a une valorisation/),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('Fonds euro').length).toBeGreaterThan(0);
  });

  it('does not warn when a term deposit is tracked from its current value only', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.termDeposit}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'term-deposit-balance',
              createLatestValuation('term-deposit-balance'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '0.00',
            id: 'term-deposit-balance',
            label: 'Compte à terme',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(/Ce support a une valorisation/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Écart avec les opérations saisies'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Compte à terme')).toBeVisible();
  });

  it('keeps funded valuation-only amount-based supports quiet during onboarding', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        hasFundingTransaction
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '0.00',
            id: 'support-funded-valuation-only',
            label: 'Fonds euro',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(/Ce support a une valorisation/),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('Fonds euro').length).toBeGreaterThan(0);
  });

  it('uses balance wording and hides manual position creation for bank savings', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-balance',
              {
                portfolioPositionId: 'position-balance',
                valuedAt: new Date('2026-06-29T00:00:00.000Z'),
                value: '1050.00',
              },
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
            holdingMetric: 'AMOUNT',
            holdingValue: '4500.00',
            id: 'position-balance',
            label: 'Solde Livret A',
            symbol: null,
          },
        ]}
      />,
    );

    expect(screen.getByRole('tab', { name: /Solde 1/i })).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Solde du compte' }),
    ).toBeInTheDocument();
    expect(document.body).toHaveTextContent('Solde relevé');
    expect(
      screen
        .queryAllByRole('columnheader')
        .map((header) => header.textContent?.trim())
        .filter(Boolean),
    ).toEqual([]);
    expect(screen.getAllByText('Solde du compte').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Total des opérations saisies'),
    ).toBeInTheDocument();
    expect(screen.getByText('1 050,00 €')).toBeInTheDocument();
    expect(screen.getByText('Relevé le 29/06/2026')).toBeInTheDocument();
    expect(
      screen.getByText('Écart avec les opérations saisies'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Ajoutez le mouvement manquant ou corrigez le solde relevé si votre banque affiche un autre montant.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('-3 450,00 €')).toBeInTheDocument();
    expect(screen.queryByText('Détails du solde')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Solde estimé par mouvements'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Détention')).not.toBeInTheDocument();
    expect(screen.queryByText('Suivi')).not.toBeInTheDocument();
    expect(screen.queryByText('Plus-value latente')).not.toBeInTheDocument();
    expect(screen.queryByText('Performance')).not.toBeInTheDocument();
    expect(screen.queryByText('Indicateurs')).not.toBeInTheDocument();
    expect(screen.queryByText('TWR')).not.toBeInTheDocument();
    expect(screen.queryByText('TRI annualisé')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un support' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Actions' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Archiver' }),
    ).not.toBeInTheDocument();
  });

  it('uses balance setup guidance for bank savings onboarding', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        currency="EUR"
        isAccountOnboarding
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
            hasHoldingHistory: false,
            hasLinkedHistory: false,
            holdingMetric: 'AMOUNT',
            holdingValue: '0.00',
            id: 'position-balance',
            label: 'Solde Livret A',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Ajoutez un solde initial, une opération ou une valorisation pour commencer le suivi de ce solde.',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/commencer le suivi de ce support/),
    ).not.toBeInTheDocument();
  });

  it('keeps balance setup guidance after an initial balance until a valuation is added', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
            hasHoldingHistory: true,
            hasLinkedHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '2500.00',
            id: 'position-balance-initial-no-valuation',
            label: 'Solde Livret A',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Solde de départ enregistré. Ajoutez le solde relevé actuel pour afficher ce compte dans votre patrimoine.',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/commencer le suivi de ce solde/),
    ).not.toBeInTheDocument();
  });

  it('hides balance setup guidance once an initial balance has a valuation', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-balance-initial-valued',
              createLatestValuation('position-balance-initial-valued'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
            hasHoldingHistory: true,
            hasLinkedHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '2500.00',
            id: 'position-balance-initial-valued',
            label: 'Solde Livret A',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(/Ajoutez le solde relevé actuel/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/commencer le suivi de ce solde/),
    ).not.toBeInTheDocument();
  });

  it('shows balance valuation guidance when a balance operation changed after the latest valuation', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        currency="EUR"
        latestPositionValuations={
          new Map([
            [
              'position-balance-stale-valuation',
              createLatestValuation('position-balance-stale-valuation'),
            ],
          ])
        }
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
            hasHoldingHistory: true,
            hasLinkedHistory: true,
            holdingChangeAfterLatestValuation: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '2750.00',
            id: 'position-balance-stale-valuation',
            label: 'Solde Livret A',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Opération enregistrée depuis le dernier solde relevé. Ajoutez un nouveau solde relevé pour mettre à jour ce compte dans le patrimoine.',
      ).length,
    ).toBeGreaterThan(0);
  });
});

function normalizeRenderedText(value: string) {
  return value.replace(/[\u00a0\u202f]/g, ' ');
}

function createTransaction(
  overrides: Partial<PortfolioTransactionSummary> &
    Pick<
      PortfolioTransactionSummary,
      'amount' | 'id' | 'kind' | 'portfolioPositionId'
    >,
): PortfolioTransactionSummary {
  const executedAt =
    overrides.executedAt ?? new Date('2026-01-01T00:00:00.000Z');

  return {
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    createdAt: executedAt,
    currency: 'EUR',
    description: null,
    executedAt,
    feeAmount: null,
    quantity: null,
    unitPrice: null,
    updatedAt: executedAt,
    ...overrides,
    amount: overrides.amount,
    id: overrides.id,
    kind: overrides.kind,
    portfolioPositionId: overrides.portfolioPositionId,
  };
}

function createValuationSnapshot(
  overrides: Partial<PortfolioValuationSnapshotSummary> &
    Pick<
      PortfolioValuationSnapshotSummary,
      'id' | 'portfolioPositionId' | 'value'
    >,
): PortfolioValuationSnapshotSummary {
  const valuedAt = overrides.valuedAt ?? new Date('2026-01-01T00:00:00.000Z');

  return {
    createdAt: valuedAt,
    positionAssetType: 'ETF',
    positionLabel: positionFixture.label,
    positionSymbol: positionFixture.symbol,
    source: 'MANUAL',
    updatedAt: valuedAt,
    valuedAt,
    ...overrides,
    id: overrides.id,
    portfolioPositionId: overrides.portfolioPositionId,
    value: overrides.value,
  };
}

const positionFixture: PortfolioPositionHoldingSummary = {
  assetType: 'STOCK',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  hasHoldingHistory: true,
  hasLinkedHistory: true,
  holdingMetric: 'QUANTITY',
  holdingValue: '10.00000000',
  id: 'position-world',
  isin: null,
  label: 'Amundi MSCI World',
  symbol: 'CW8',
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

function createLatestValuation(
  portfolioPositionId: string,
): PortfolioPositionLatestValuationSummary {
  return {
    portfolioPositionId,
    valuedAt: new Date('2026-01-02T00:00:00.000Z'),
    value: '1000.00',
  };
}
