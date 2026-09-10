import { describe, expect, it, jest } from '@jest/globals';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { toast } from 'sonner';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_IMPORT_ROW_STATUSES,
} from '@/lib/constants/portfolio';
import {
  PORTFOLIO_IMPORT_MAX_CSV_BYTES,
  PORTFOLIO_IMPORT_MAX_DATA_ROWS,
} from '@/lib/portfolio/imports/portfolio-import-limits';
import { createValuationImportCsvWithDataRows } from '@/tests/support/csv';

import type { PortfolioImportActionState } from '../_actions/portfolio-import-actions';

const refreshMock = jest.fn();
const captureAnalyticsEventMock = jest.fn();

type PortfolioImportFormAction = (
  previousState: PortfolioImportActionState,
  formData: FormData,
) => Promise<PortfolioImportActionState>;

const stagePortfolioImportCsvActionMock = jest.fn(
  async (
    _previousState: PortfolioImportActionState,
    formData: FormData,
  ): Promise<PortfolioImportActionState> => ({
    batch: createBatchPreview({
      kind:
        formData.get('kind')?.toString() ??
        PORTFOLIO_IMPORT_KINDS.valuationsCsv,
    }),
    focusField: null,
    message:
      'Les valorisations sont prêtes à être vérifiées avant application.',
    status: 'success',
  }),
) as jest.MockedFunction<PortfolioImportFormAction>;
const applyPortfolioImportBatchActionMock = jest.fn(
  async (): Promise<PortfolioImportActionState> => ({
    batch: createBatchPreview({ status: 'APPLIED' }),
    focusField: null,
    message: '1 ligne(s) appliquée(s).',
    status: 'success',
  }),
) as jest.MockedFunction<PortfolioImportFormAction>;
const rejectPortfolioImportBatchActionMock = jest.fn(
  async (): Promise<PortfolioImportActionState> => ({
    batch: null,
    focusField: null,
    message: 'Import rejeté.',
    status: 'success',
  }),
) as jest.MockedFunction<PortfolioImportFormAction>;

jest.mock('../_actions/portfolio-import-actions', () => ({
  applyPortfolioImportBatchAction: applyPortfolioImportBatchActionMock,
  rejectPortfolioImportBatchAction: rejectPortfolioImportBatchActionMock,
  stagePortfolioImportCsvAction: stagePortfolioImportCsvActionMock,
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

jest.mock('@/lib/analytics/client', () => ({
  ANALYTICS_ERROR_CATEGORIES: {
    clientValidation: 'client_validation',
    unknown: 'unknown',
  },
  ANALYTICS_EVENTS: {
    importCompleted: 'import_completed',
    importFailed: 'import_failed',
    importStarted: 'import_started',
    onboardingStepCompleted: 'onboarding_step_completed',
  },
  ANALYTICS_ONBOARDING_STEPS: {
    import: 'import',
  },
  ANALYTICS_SOURCES: {
    onboarding: 'onboarding',
  },
  captureAnalyticsEvent: (...args: unknown[]) =>
    captureAnalyticsEventMock(...args),
  getAnalyticsImportKind: (kind: string) =>
    kind === 'POSITIONS_CSV'
      ? 'positions_csv'
      : kind === 'TRANSACTIONS_CSV'
        ? 'transactions_csv'
        : kind === 'VALUATIONS_CSV'
          ? 'valuations_csv'
          : undefined,
}));

describe('PortfolioImportDialog', () => {
  it('uses the same crypto example in the preview, clipboard and download', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    const writeText = jest
      .fn<(text: string) => Promise<void>>()
      .mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    render(
      <PortfolioImportDialog
        accountId="crypto-account"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        kind={PORTFOLIO_IMPORT_KINDS.positionsCsv}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));
    const download = screen.getByRole('button', {
      name: 'Télécharger le modèle',
    });
    const csv = decodeURIComponent(
      download.getAttribute('href')!.split(',').slice(1).join(','),
    );
    expect(csv).toContain(';CRYPTO;');
    expect(csv).not.toContain(';ETF;');
    expect(
      screen.getByText(
        (_, node) => node?.tagName === 'PRE' && node.textContent === csv,
      ),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Copier le modèle' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(csv));
  });

  const successToastSpy = jest.spyOn(toast, 'success');

  beforeEach(() => {
    jest.clearAllMocks();
    captureAnalyticsEventMock.mockReset();
    successToastSpy.mockImplementation(() => 'success-toast');
  });

  it('uses the shared primary action treatment for a phone-width account import trigger', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');

    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        triggerLabel="Importer"
        triggerPresentation="primary"
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Importer' });

    expect(trigger).toHaveClass('w-full', 'sm:w-auto');
    expect(trigger).toHaveClass('bg-[var(--app-action-primary-surface)]');
  });

  it.each([
    {
      csvText: [
        'position_label;asset_type;symbol;isin',
        'ETF World;ETF;CW8;LU1681043599',
      ].join('\n'),
      kind: PORTFOLIO_IMPORT_KINDS.positionsCsv,
      resultButtonLabel: 'Voir les supports',
      resultSummary: '3 supports créés.',
      triggerLabel: 'Importer des supports',
    },
    {
      csvText: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2026-05-12;ACHAT;ETF World;LU1681043599;CW8;2;500;1000;0;EUR;Achat importé;buy-1',
      ].join('\n'),
      kind: PORTFOLIO_IMPORT_KINDS.transactionsCsv,
      resultButtonLabel: 'Voir les opérations',
      resultSummary: '3 opérations créées.',
      triggerLabel: 'Importer des opérations',
    },
    {
      csvText: [
        'date;position_label;isin;symbol;value;currency',
        '2026-05-12;ETF World;LU1681043599;CW8;12345,67;EUR',
      ].join('\n'),
      kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
      resultButtonLabel: 'Voir les valorisations',
      resultSummary: '3 valorisations ajoutées ou mises à jour.',
      triggerLabel: 'Importer des valorisations',
    },
  ])(
    'shows success feedback before refreshing after applying a $kind import',
    async ({
      csvText,
      kind,
      resultButtonLabel,
      resultSummary,
      triggerLabel,
    }) => {
      stagePortfolioImportCsvActionMock.mockImplementationOnce(
        async (): Promise<PortfolioImportActionState> => ({
          batch: createBatchPreview({ kind }),
          focusField: null,
          message: 'Import prêt à être vérifié avant application.',
          status: 'success',
        }),
      );
      applyPortfolioImportBatchActionMock.mockImplementationOnce(
        async (): Promise<PortfolioImportActionState> => ({
          batch: createBatchPreview({ kind, status: 'APPLIED' }),
          focusField: null,
          message: '1 ligne(s) appliquée(s).',
          status: 'success',
        }),
      );
      const { PortfolioImportDialog } =
        await import('./portfolio-import-dialog');

      render(
        <PortfolioImportDialog
          accountId="account-1"
          accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
          kind={kind}
          triggerLabel={triggerLabel}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: triggerLabel }));
      const dialog = screen.getByRole('dialog', { name: triggerLabel });

      fireEvent.change(
        within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
        {
          target: { value: csvText },
        },
      );
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Prévisualiser' }),
      );

      expect(await within(dialog).findByText('Prévisualisation')).toBeVisible();
      fireEvent.click(
        within(dialog).getByRole('button', {
          name: 'Appliquer l’import',
        }),
      );

      await waitFor(() => {
        expect(applyPortfolioImportBatchActionMock).toHaveBeenCalled();
      });
      await waitFor(() => {
        expect(successToastSpy).toHaveBeenCalledWith(
          '1 ligne(s) appliquée(s).',
        );
      });
      expect(refreshMock).not.toHaveBeenCalled();
      expect(captureAnalyticsEventMock).toHaveBeenCalledWith('import_started', {
        import_kind: getExpectedAnalyticsImportKind(kind),
        onboarding_step: 'import',
        source: 'onboarding',
      });
      expect(captureAnalyticsEventMock).toHaveBeenCalledWith(
        'import_completed',
        {
          import_kind: getExpectedAnalyticsImportKind(kind),
          onboarding_step: 'import',
          source: 'onboarding',
        },
      );
      expect(await within(dialog).findByText('Import terminé')).toBeVisible();
      expect(within(dialog).getByText(resultSummary)).toBeVisible();

      fireEvent.click(
        within(dialog).getByRole('button', { name: resultButtonLabel }),
      );

      expect(refreshMock).toHaveBeenCalledTimes(1);
    },
  );

  it('explains coded values in portfolio import templates', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    const { unmount } = render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.positionsCsv}
        triggerLabel="Importer des supports"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des supports' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Colonnes attendues' }));

    expect(
      screen.getAllByText(
        (content) =>
          content.includes('STOCK (action)') &&
          content.includes('OTHER (autre)'),
      ).length,
    ).toBeGreaterThan(0);

    unmount();

    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.positionsCsv}
        positionImportSubjectPlural="actifs"
        triggerLabel="Importer des actifs"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des actifs' }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Importer des actifs' }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Colonnes attendues' }));
    expect(
      screen.getAllByText("Nom de l'actif à créer.").length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(
        'Type d’actif. Valeurs acceptées : CRYPTO pour un compte crypto.',
      ).length,
    ).toBeGreaterThan(0);

    unmount();

    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.transactionsCsv}
        triggerLabel="Importer des opérations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des opérations' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Colonnes attendues' }));

    expect(
      screen.getAllByText(/SOLDE_INITIAL \(position initiale\)/).length,
    ).toBeGreaterThan(0);
  });

  it('shows a paid-plan gate instead of the import form when CSV imports are not included', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        canUsePortfolioImports={false}
        kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
        triggerLabel="Importer des valorisations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des valorisations' }),
    );

    expect(
      screen.getByRole('dialog', {
        name: 'Importer un CSV',
      }),
    ).toBeVisible();
    expect(screen.getByText(/L’import CSV est inclus/i)).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL&interval=annual');
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO&interval=annual',
    );
    expect(stagePortfolioImportCsvActionMock).not.toHaveBeenCalled();
  });

  it('opens upgrade choices when applying an import would exceed valuation quota', async () => {
    applyPortfolioImportBatchActionMock.mockResolvedValueOnce({
      batch: createBatchPreview(),
      focusField: null,
      message:
        'Votre plan actuel ne permet pas d’ajouter autant de valorisations. Choisissez Essentiel ou Pro depuis la page Abonnement pour augmenter cette limite.',
      status: 'error',
    });
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
        triggerLabel="Importer des valorisations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des valorisations' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des valorisations',
    });

    fireEvent.change(
      within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
      {
        target: {
          value: [
            'date;position_label;isin;symbol;value;currency',
            '2026-05-12;ETF World;FR0014003IY1;CW8;12345,67;EUR',
          ].join('\n'),
        },
      },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    );

    expect(await within(dialog).findByText('Prévisualisation')).toBeVisible();
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Appliquer l’import',
      }),
    );

    expect(
      await screen.findByRole('dialog', {
        name: 'Limite de valorisations atteinte',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL&interval=annual');
    expect(
      screen.queryByText(/Votre plan actuel ne permet pas d’ajouter autant/),
    ).not.toBeInTheDocument();
  });

  it('scrolls the import dialog to the top when staging returns an error', async () => {
    const scrollToMock = jest.fn();
    const originalScrollTo = HTMLElement.prototype.scrollTo;
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: scrollToMock,
    });
    stagePortfolioImportCsvActionMock.mockResolvedValueOnce({
      batch: null,
      focusField: 'csvText',
      message:
        'Le fichier CSV est invalide. Vérifiez le séparateur ; et les colonnes du template.',
      status: 'error',
    });

    try {
      const { PortfolioImportDialog } =
        await import('./portfolio-import-dialog');
      render(
        <PortfolioImportDialog
          accountId="account-1"
          accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
          kind={PORTFOLIO_IMPORT_KINDS.positionsCsv}
          triggerLabel="Importer des supports"
        />,
      );

      fireEvent.click(
        screen.getByRole('button', { name: 'Importer des supports' }),
      );
      const dialog = screen.getByRole('dialog', {
        name: 'Importer des supports',
      });

      fireEvent.change(
        within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
        {
          target: {
            value: ['bad;csv', '1;2'].join('\n'),
          },
        },
      );
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Prévisualiser' }),
      );

      expect(
        await within(dialog).findByText(/Le fichier CSV est invalide/),
      ).toBeVisible();
      await waitFor(() => {
        expect(scrollToMock).toHaveBeenCalledWith({
          behavior: 'smooth',
          top: 0,
        });
      });
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
        configurable: true,
        value: originalScrollTo,
      });
    }
  });

  it('loads CSV content from an uploaded file and stages that file name', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
        triggerLabel="Importer des valorisations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des valorisations' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des valorisations',
    });
    const csvText = [
      'date;position_label;isin;symbol;value;currency',
      '2026-05-12;ETF World;FR0014003IY1;CW8;12345,67;EUR',
    ].join('\n');

    fireEvent.change(within(dialog).getByLabelText(/Fichier CSV/), {
      target: {
        files: [
          new File([csvText], 'valorisations-import.csv', {
            type: 'text/csv',
          }),
        ],
      },
    });

    await waitFor(() => {
      expect(
        within(dialog).getByLabelText(
          /Contenu CSV à prévisualiser/,
        ) as HTMLTextAreaElement,
      ).toHaveValue(csvText);
    });

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    );

    await waitFor(() => {
      expect(stagePortfolioImportCsvActionMock).toHaveBeenCalled();
    });
    const stagedFormData = stagePortfolioImportCsvActionMock.mock.calls[0]?.[1];
    expect(stagedFormData?.get('fileName')).toBe('valorisations-import.csv');
    expect(stagedFormData?.get('csvText')).toBe(csvText);
  });

  it('stages manually pasted CSV content when no file is uploaded', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
        triggerLabel="Importer des valorisations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des valorisations' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des valorisations',
    });
    const csvText = [
      'date;position_label;isin;symbol;value;currency',
      '2026-05-12;ETF World;FR0014003IY1;CW8;12345,67;EUR',
    ].join('\n');

    fireEvent.change(
      within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
      {
        target: { value: csvText },
      },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    );

    await waitFor(() => {
      expect(stagePortfolioImportCsvActionMock).toHaveBeenCalled();
    });
    const stagedFormData = stagePortfolioImportCsvActionMock.mock.calls[0]?.[1];
    expect(stagedFormData?.get('fileName')).toBe(
      'patriviz-valorisations-template.csv',
    );
    expect(stagedFormData?.get('csvText')).toBe(csvText);
  });

  it('translates coded support types in the import preview', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.positionsCsv}
        triggerLabel="Importer des supports"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des supports' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des supports',
    });

    fireEvent.change(
      within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
      {
        target: {
          value: [
            'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
            'Fonds euro Suravenir;EURO_FUND;;;;;Support garanti assurance-vie;;;;;;;;',
          ].join('\n'),
        },
      },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    );

    expect(await within(dialog).findByText('Prévisualisation')).toBeVisible();
    expect(within(dialog).getByText('EURO_FUND (Fonds euros)')).toBeVisible();
  });

  it('shows translated transaction fields with their CSV column names', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.transactionsCsv}
        triggerLabel="Importer des opérations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des opérations' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des opérations',
    });

    fireEvent.change(
      within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
      {
        target: {
          value: [
            'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
            '2026-05-12;VERSEMENT;;;;;;15000,00;0;EUR;Versement initial;cash-1',
          ].join('\n'),
        },
      },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    );

    expect(await within(dialog).findByText('Prévisualisation')).toBeVisible();
    expect(within(dialog).getByText('Montant (gross_amount)')).toBeVisible();
    expect(within(dialog).getAllByText('Frais (fees)').length).toBeGreaterThan(
      0,
    );
    expect(
      within(dialog).getByText('Référence d’import (external_id)'),
    ).toBeVisible();
  });

  it('blocks preview when a locked dialog receives a CSV from another import type', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.positionsCsv}
        triggerLabel="Importer des supports"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des supports' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des supports',
    });

    fireEvent.change(
      within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
      {
        target: {
          value: [
            'date;position_label;isin;symbol;value;currency',
            '2026-05-12;ETF World;FR0014003IY1;CW8;12345,67;EUR',
          ].join('\n'),
        },
      },
    );

    expect(
      within(dialog).getByText(
        'Ce fichier ressemble à un CSV de valorisations. Sélectionnez le type d’import valorisations avant de prévisualiser.',
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    ).toBeDisabled();
    expect(stagePortfolioImportCsvActionMock).not.toHaveBeenCalled();
  });

  it('disables staging when pasted CSV content exceeds the row limit', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
        triggerLabel="Importer des valorisations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des valorisations' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des valorisations',
    });

    fireEvent.change(
      within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
      {
        target: {
          value: createValuationImportCsvWithDataRows(
            PORTFOLIO_IMPORT_MAX_DATA_ROWS + 1,
          ),
        },
      },
    );

    expect(
      within(dialog).getByText(
        'Le CSV contient trop de lignes pour un import.',
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    ).toBeDisabled();
    expect(stagePortfolioImportCsvActionMock).not.toHaveBeenCalled();
  });

  it('rejects an oversized uploaded CSV before it reaches the server action', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
        triggerLabel="Importer des valorisations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des valorisations' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des valorisations',
    });
    const oversizedCsv = 'x'.repeat(PORTFOLIO_IMPORT_MAX_CSV_BYTES + 1);

    fireEvent.change(within(dialog).getByLabelText(/Fichier CSV/), {
      target: {
        files: [
          new File([oversizedCsv], 'too-large.csv', {
            type: 'text/csv',
          }),
        ],
      },
    });

    expect(
      await within(dialog).findByText(
        'Le fichier CSV dépasse la taille maximale autorisée.',
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    ).toBeDisabled();
    expect(stagePortfolioImportCsvActionMock).not.toHaveBeenCalled();
  });

  it('shows staged row statuses and submits the selected batch for application', async () => {
    applyPortfolioImportBatchActionMock.mockImplementationOnce(
      async (): Promise<PortfolioImportActionState> => ({
        batch: createBatchPreview({ status: 'FAILED' }),
        focusField: null,
        message: '1 ligne(s) appliquée(s).',
        status: 'success',
      }),
    );
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
        triggerLabel="Importer des valorisations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des valorisations' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des valorisations',
    });
    fireEvent.change(
      within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
      {
        target: {
          value: [
            'date;position_label;isin;symbol;value;currency',
            '2026-05-12;ETF World;FR0014003IY1;CW8;12345,67;EUR',
          ].join('\n'),
        },
      },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    );

    expect(await within(dialog).findByLabelText('Prêtes 1')).toBeVisible();
    expect(within(dialog).getByLabelText('À résoudre 1')).toBeVisible();
    expect(within(dialog).getByLabelText('Erreurs 1')).toBeVisible();
    expect(within(dialog).getByText('Support introuvable')).toBeVisible();
    expect(within(dialog).getByText('Valeur invalide')).toBeVisible();

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Appliquer l’import',
      }),
    );

    await waitFor(() => {
      expect(applyPortfolioImportBatchActionMock).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(successToastSpy).toHaveBeenCalledWith('1 ligne(s) appliquée(s).');
    });
    expect(refreshMock).not.toHaveBeenCalled();
    const appliedFormData =
      applyPortfolioImportBatchActionMock.mock.calls[0]?.[1];
    expect(appliedFormData?.get('accountId')).toBe('account-1');
    expect(appliedFormData?.get('batchId')).toBe('batch-1');
    expect(appliedFormData?.get('kind')).toBe(
      PORTFOLIO_IMPORT_KINDS.valuationsCsv,
    );
    expect(await within(dialog).findByText('Import terminé')).toBeVisible();
    expect(
      within(dialog).getByText('1 valorisation ajoutée ou mise à jour.'),
    ).toBeVisible();
    expect(within(dialog).getByText(/2 lignes non appliquées/)).toBeVisible();
    expect(within(dialog).getByText('Lignes non appliquées')).toBeVisible();
    expect(within(dialog).getByText('Support introuvable')).toBeVisible();
    expect(
      within(dialog).queryByRole('button', { name: 'Appliquer l’import' }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Importer un autre fichier',
      }),
    );

    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(
      within(dialog).getByLabelText(
        /Contenu CSV à prévisualiser/,
      ) as HTMLTextAreaElement,
    ).toHaveValue('');
    expect(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    ).toBeVisible();
    expect(
      within(dialog).queryByText(
        'Les valorisations sont prêtes à être vérifiées avant application.',
      ),
    ).not.toBeInTheDocument();
  });

  it('clears the staged CSV after rejecting an import', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
        triggerLabel="Importer des valorisations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des valorisations' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Importer des valorisations',
    });
    const csvText = [
      'date;position_label;isin;symbol;value;currency',
      '2026-05-12;ETF World;FR0014003IY1;CW8;12345,67;EUR',
    ].join('\n');

    fireEvent.change(
      within(dialog).getByLabelText(/Contenu CSV à prévisualiser/),
      {
        target: { value: csvText },
      },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    );
    expect(await within(dialog).findByText('Prévisualisation')).toBeVisible();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Rejeter l’import' }),
    );

    await waitFor(() => {
      expect(rejectPortfolioImportBatchActionMock).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(
        within(dialog).getByLabelText(
          /Contenu CSV à prévisualiser/,
        ) as HTMLTextAreaElement,
      ).toHaveValue('');
    });
    expect(within(dialog).getByText('Choisir un fichier')).toBeVisible();
    await waitFor(() => {
      expect(
        within(dialog).queryByText('Prévisualisation'),
      ).not.toBeInTheDocument();
    });

    const secondCsvText = [
      'date;position_label;isin;symbol;value;currency',
      '2026-05-13;ETF World;FR0014003IY1;CW8;15000,00;EUR',
    ].join('\n');

    fireEvent.change(within(dialog).getByLabelText(/Fichier CSV/), {
      target: {
        files: [
          new File([secondCsvText], 'valorisations-second-import.csv', {
            type: 'text/csv',
          }),
        ],
      },
    });
    await waitFor(() => {
      expect(
        within(dialog).getByLabelText(
          /Contenu CSV à prévisualiser/,
        ) as HTMLTextAreaElement,
      ).toHaveValue(secondCsvText);
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Prévisualiser' }),
    );

    await waitFor(() => {
      expect(stagePortfolioImportCsvActionMock).toHaveBeenCalledTimes(2);
    });
    expect(await within(dialog).findByText('Prévisualisation')).toBeVisible();
    expect(within(dialog).getByLabelText('Prêtes 1')).toBeVisible();
  });

  it('does not close on outside click', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
        triggerLabel="Importer des valorisations"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Importer des valorisations' }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Importer des valorisations' }),
    ).toBeVisible();

    fireEvent.click(
      document.querySelector('[data-slot="dialog-backdrop"]') as Element,
    );

    expect(
      screen.getByRole('dialog', { name: 'Importer des valorisations' }),
    ).toBeVisible();
  });
});

function createBatchPreview({
  kind = PORTFOLIO_IMPORT_KINDS.valuationsCsv,
  status = 'STAGED',
}: {
  kind?: string;
  status?: 'APPLIED' | 'FAILED' | 'STAGED';
} = {}): NonNullable<PortfolioImportActionState['batch']> {
  let rows;
  const isResultStatus = status !== 'STAGED';
  const hasUnresolvedRows = status !== 'APPLIED';
  const appliedRows = status === 'APPLIED' ? 3 : isResultStatus ? 1 : 0;

  if (kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    rows = [
      {
        errorMessage: null,
        id: 'row-ready',
        rawData: {
          asset_type: 'EURO_FUND',
          notes: 'Support garanti assurance-vie',
          position_label: 'Fonds euro Suravenir',
        },
        rowIndex: 1,
        status: PORTFOLIO_IMPORT_ROW_STATUSES.ready,
      },
      {
        errorMessage: 'Support déjà existant',
        id: 'row-needs-resolution',
        rawData: {
          asset_type: 'ETF',
          position_label: 'ETF World',
        },
        rowIndex: 2,
        status: PORTFOLIO_IMPORT_ROW_STATUSES.needsResolution,
      },
      {
        errorMessage: 'Type invalide',
        id: 'row-error',
        rawData: {
          asset_type: 'UNKNOWN',
          position_label: 'Support inconnu',
        },
        rowIndex: 3,
        status: PORTFOLIO_IMPORT_ROW_STATUSES.error,
      },
    ];
  } else if (kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    rows = [
      {
        errorMessage: null,
        id: 'row-ready',
        rawData: {
          currency: 'EUR',
          date: '2026-05-12',
          description: 'Versement initial',
          external_id: 'cash-1',
          fees: '0',
          gross_amount: '15000,00',
          type: 'VERSEMENT',
        },
        rowIndex: 1,
        status: PORTFOLIO_IMPORT_ROW_STATUSES.ready,
      },
      {
        errorMessage:
          'Ligne invalide : renseignez le montant total dans gross_amount et les frais dans fees. Laissez quantity et unit_price vides pour les opérations sans support.',
        id: 'row-needs-resolution',
        rawData: {
          currency: 'EUR',
          date: '2026-05-13',
          fees: '0',
          type: 'VERSEMENT',
          unit_price: '15000,00',
        },
        rowIndex: 2,
        status: PORTFOLIO_IMPORT_ROW_STATUSES.needsResolution,
      },
      {
        errorMessage: 'Type invalide',
        id: 'row-error',
        rawData: {
          currency: 'EUR',
          date: '2026-05-14',
          type: 'ACHETER',
        },
        rowIndex: 3,
        status: PORTFOLIO_IMPORT_ROW_STATUSES.error,
      },
    ];
  } else {
    rows = [
      {
        errorMessage: null,
        id: 'row-ready',
        rawData: {
          currency: 'EUR',
          date: '2026-05-12',
          position_label: 'ETF World',
          value: '12345,67',
        },
        rowIndex: 1,
        status: PORTFOLIO_IMPORT_ROW_STATUSES.ready,
      },
      {
        errorMessage: 'Support introuvable',
        id: 'row-needs-resolution',
        rawData: {
          currency: 'EUR',
          date: '2026-05-13',
          position_label: 'Position inconnue',
          value: '100,00',
        },
        rowIndex: 2,
        status: PORTFOLIO_IMPORT_ROW_STATUSES.needsResolution,
      },
      {
        errorMessage: 'Valeur invalide',
        id: 'row-error',
        rawData: {
          currency: 'EUR',
          date: '2026-05-14',
          position_label: 'ETF World',
          value: '-10',
        },
        rowIndex: 3,
        status: PORTFOLIO_IMPORT_ROW_STATUSES.error,
      },
    ];
  }

  return {
    id: 'batch-1',
    kind: kind as NonNullable<PortfolioImportActionState['batch']>['kind'],
    rowCount: 3,
    rowStatusCounts: {
      APPLIED: appliedRows,
      ERROR: hasUnresolvedRows ? 1 : 0,
      IGNORED: 0,
      NEEDS_RESOLUTION: hasUnresolvedRows ? 1 : 0,
      READY: status === 'STAGED' ? 1 : 0,
    },
    rows: isResultStatus
      ? rows.map((row) =>
          status === 'APPLIED' || row.id === 'row-ready'
            ? { ...row, status: PORTFOLIO_IMPORT_ROW_STATUSES.applied }
            : row,
        )
      : rows,
    status,
  };
}

function getExpectedAnalyticsImportKind(kind: string) {
  if (kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return 'positions_csv';
  }

  if (kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    return 'transactions_csv';
  }

  return 'valuations_csv';
}
