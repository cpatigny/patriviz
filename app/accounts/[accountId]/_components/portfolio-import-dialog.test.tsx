import { describe, expect, it, jest } from '@jest/globals';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_IMPORT_ROW_STATUSES,
} from '@/lib/constants/portfolio';
import {
  PORTFOLIO_IMPORT_MAX_CSV_BYTES,
  PORTFOLIO_IMPORT_MAX_DATA_ROWS,
} from '@/lib/portfolio/imports/portfolio-import-limits';
import { createValuationImportCsvWithDataRows } from '@/tests/support/csv';

import type { PortfolioImportActionState } from '../_actions/portfolio-import-actions';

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

describe('PortfolioImportDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('explains coded values in portfolio import templates', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    const { unmount } = render(
      <PortfolioImportDialog
        accountId="account-1"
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
    ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL');
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO',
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
    ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL');
    expect(
      screen.queryByText(/Votre plan actuel ne permet pas d’ajouter autant/),
    ).not.toBeInTheDocument();
  });

  it('loads CSV content from an uploaded file and stages that file name', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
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

  it('blocks preview when a locked dialog receives a CSV from another import type', async () => {
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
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
    const { PortfolioImportDialog } = await import('./portfolio-import-dialog');
    render(
      <PortfolioImportDialog
        accountId="account-1"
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
  status?: 'APPLIED' | 'STAGED';
} = {}): NonNullable<PortfolioImportActionState['batch']> {
  return {
    id: 'batch-1',
    kind: kind as NonNullable<PortfolioImportActionState['batch']>['kind'],
    rowCount: 3,
    rowStatusCounts: {
      APPLIED: status === 'APPLIED' ? 1 : 0,
      ERROR: status === 'STAGED' ? 1 : 0,
      IGNORED: 0,
      NEEDS_RESOLUTION: status === 'STAGED' ? 1 : 0,
      READY: status === 'STAGED' ? 1 : 0,
    },
    rows: [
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
    ],
    status,
  };
}
