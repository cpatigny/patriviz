import { afterEach, describe, expect, it, jest } from '@jest/globals';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import { PerformanceCalculatorClient } from './performance-calculator-client';
import { encodeScenarioHash } from './scenarios/scenario-serialization';

describe('PerformanceCalculatorClient', () => {
  it.each(['global', 'modified-dietz', 'tri', 'twr'] as const)(
    'exposes separately labelled input and result regions for %s',
    (mode) => {
      render(<PerformanceCalculatorClient mode={mode} />);
      expect(screen.getByRole('region', { name: 'Vos données' })).toBeVisible();
      expect(
        screen.getByRole('region', { name: 'Vos résultats' }),
      ).toBeVisible();
    },
  );

  it('updates the workspace result reactively and clears it on reset', () => {
    render(<PerformanceCalculatorClient mode="global" />);
    const result = screen.getByRole('region', { name: 'Vos résultats' });
    expect(within(result).queryByText(/23,50/u)).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Utiliser un exemple' }),
    );
    for (const remove of screen.getAllByRole('button', {
      name: 'Supprimer la ligne',
    })) {
      fireEvent.click(remove);
    }
    expect(within(result).getByText(/23,50/u)).toBeVisible();
    fireEvent.change(screen.getByRole('textbox', { name: 'Valeur finale' }), {
      target: { value: '11000' },
    });
    expect(within(result).getByText(/10,00/u)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(within(result).queryByText(/10,00/u)).not.toBeInTheDocument();
  });

  afterEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('keeps the global calculator simple until TWR valuations are requested', () => {
    render(<PerformanceCalculatorClient mode="global" />);

    expect(screen.getByText('Performance sur la période')).toBeVisible();
    expect(screen.getByText('Rendement personnel annualisé')).toBeVisible();
    expect(screen.getByText('Scénarios et partage')).toBeVisible();
    expect(
      screen.getByRole('button', {
        name: 'Ajouter les valorisations',
      }),
    ).toBeVisible();
    expect(
      screen.queryByText('Valorisations nécessaires au TWR'),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ajouter les valorisations',
      }),
    );

    expect(screen.getByText('Valorisations nécessaires au TWR')).toBeVisible();
  });

  it('shows ambiguous TRI as a primary state without a principal rate', async () => {
    loadXirrScenario([
      { amount: '1000', date: '2026-01-01', id: 'flow-1', kind: 'investment' },
      { amount: '2500', date: '2026-06-01', id: 'flow-2', kind: 'income' },
      { amount: '1700', date: '2027-01-01', id: 'flow-3', kind: 'investment' },
      { amount: '500', date: '2027-06-01', id: 'flow-4', kind: 'final_value' },
    ]);

    render(<PerformanceCalculatorClient mode="tri" />);

    expect(
      await screen.findByText('Résultat potentiellement ambigu'),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Un TRI unique ne peut pas être interprété de manière fiable/u,
      ),
    ).toBeVisible();
  });

  it('warns when XIRR annualizes a short period', async () => {
    loadXirrScenario([
      { amount: '1000', date: '2026-01-01', id: 'flow-1', kind: 'investment' },
      { amount: '1100', date: '2026-02-01', id: 'flow-2', kind: 'final_value' },
    ]);

    render(<PerformanceCalculatorClient mode="tri" />);

    expect(await screen.findByText(/Période courte/u)).toBeVisible();
    expect(screen.getByText('Période mesurée : 31 jours.')).toBeVisible();
  });

  it('shows scenario and sharing actions without asking for negative amounts', () => {
    render(<PerformanceCalculatorClient mode="tri" />);

    fireEvent.click(screen.getAllByRole('combobox', { name: 'Type' })[0]!);
    expect(
      screen.getByRole('option', { name: 'Argent investi' }),
    ).toBeVisible();
    expect(screen.getByRole('option', { name: 'Retrait' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Revenu' })).toBeVisible();
    expect(
      screen.getByRole('option', { name: 'Valeur finale du portefeuille' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: /Enregistrer sur cet appareil/u }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: /Partager le calculateur vide/u }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', {
        name: /Partager ce scénario avec ses données/u,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: /Ouvrir mes scénarios/u }),
    ).toBeVisible();
  });

  it('lets users remove temporary comparison hypotheses', () => {
    render(<PerformanceCalculatorClient mode="global" />);

    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer ou partager/u }),
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Comparer deux hypothèses/u }),
    );

    expect(screen.getAllByText('Comparer deux hypothèses').length).toBe(2);
    expect(screen.getByText('Hypothèse A')).toBeVisible();
    expect(screen.getByText('Hypothèse B')).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', {
        name: /Supprimer l’hypothèse Hypothèse A/u,
      }),
    );

    expect(screen.queryByText('Hypothèse A')).not.toBeInTheDocument();
    expect(screen.getByText('Hypothèse B')).toBeVisible();
  });

  it('scrolls back to the calculator when applying a temporary hypothesis', async () => {
    const scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    render(<PerformanceCalculatorClient mode="global" />);

    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer ou partager/u }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Comparer deux hypothèses/u }),
    );
    fireEvent.click(
      screen.getAllByRole('button', {
        name: 'Reprendre dans le formulaire',
      })[0]!,
    );

    await waitFor(() =>
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'start',
      }),
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Hypothèse A a été chargé dans le formulaire.',
    );
  });

  it('keeps a saved copy visible after opening the saved scenarios drawer', () => {
    render(<PerformanceCalculatorClient mode="global" />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Utiliser un exemple' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer ou partager/u }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer une copie/u }),
    );
    fireEvent.change(screen.getByLabelText('Nom du scénario'), {
      target: { value: 'Calcul test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(
      screen.getByText('1 scénario enregistré pour ce calculateur.'),
    ).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', { name: /Ouvrir mes scénarios/u }),
    );

    expect(screen.getByRole('heading', { name: 'Calcul test' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Fermer mes scénarios' }),
    ).toBeVisible();
    expect(
      screen.getByText('1 scénario enregistré pour ce calculateur.'),
    ).toBeVisible();
    expect(screen.getByText(/Ce scénario est déjà enregistré/u)).toBeVisible();
  });

  it('opens the single delete confirmation from the saved scenarios drawer', async () => {
    render(<PerformanceCalculatorClient mode="global" />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Utiliser un exemple' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer ou partager/u }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer une copie/u }),
    );
    fireEvent.change(screen.getByLabelText('Nom du scénario'), {
      target: { value: 'Calcul à supprimer' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Ouvrir mes scénarios/u }),
    );

    const drawer = screen.getByRole('dialog', { name: 'Mes scénarios' });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Supprimer' }));

    const deleteDialog = await screen.findByRole('alertdialog', {
      name: 'Supprimer ce scénario ?',
    });
    expect(deleteDialog).toHaveClass('z-[71]');
    expect(deleteDialog).toHaveClass('pointer-events-auto');
    fireEvent.click(
      within(deleteDialog).getByRole('button', { name: 'Annuler' }),
    );
    await waitFor(() => expect(drawer).toHaveAttribute('data-state', 'open'));

    fireEvent.click(within(drawer).getByRole('button', { name: 'Supprimer' }));
    const reopenedDeleteDialog = await screen.findByRole('alertdialog', {
      name: 'Supprimer ce scénario ?',
    });
    fireEvent.click(
      within(reopenedDeleteDialog).getByRole('button', { name: 'Supprimer' }),
    );

    await waitFor(() =>
      expect(
        screen.getByText('0 scénario enregistré pour ce calculateur.'),
      ).toBeVisible(),
    );
    await waitFor(() => expect(drawer).toHaveAttribute('data-state', 'closed'));
  });

  it('opens the delete all confirmation from the saved scenarios drawer', async () => {
    render(<PerformanceCalculatorClient mode="global" />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Utiliser un exemple' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer ou partager/u }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer une copie/u }),
    );
    fireEvent.change(screen.getByLabelText('Nom du scénario'), {
      target: { value: 'Calcul global' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Ouvrir mes scénarios/u }),
    );

    const nextDrawer = screen.getByRole('dialog', { name: 'Mes scénarios' });
    fireEvent.click(
      within(nextDrawer).getByRole('button', {
        name: 'Supprimer tous les scénarios',
      }),
    );

    const deleteAllDialog = await screen.findByRole('alertdialog', {
      name: 'Supprimer les 1 scénarios enregistrés sur cet appareil ?',
    });
    expect(deleteAllDialog).toHaveClass('z-[71]');
    expect(deleteAllDialog).toHaveClass('pointer-events-auto');
    fireEvent.click(
      within(deleteAllDialog).getByRole('button', { name: 'Supprimer' }),
    );

    await waitFor(() =>
      expect(
        screen.getByText('0 scénario enregistré pour ce calculateur.'),
      ).toBeVisible(),
    );
    await waitFor(() =>
      expect(nextDrawer).toHaveAttribute('data-state', 'closed'),
    );
  });

  it('renders the saved scenarios drawer with the shared overlay and close button', async () => {
    render(<PerformanceCalculatorClient mode="global" />);

    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer ou partager/u }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Ouvrir mes scénarios/u }),
    );

    const drawer = screen.getByRole('dialog', { name: 'Mes scénarios' });
    const overlay = document.querySelector('[data-slot="drawer-overlay"]');

    expect(overlay).toBeInTheDocument();
    expect(overlay).toHaveClass('backdrop-blur-sm');
    expect(
      screen.getByRole('button', { name: 'Fermer mes scénarios' }),
    ).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', { name: 'Fermer mes scénarios' }),
    );

    await waitFor(() => expect(drawer).toHaveAttribute('data-state', 'closed'));
  });

  it('scrolls back to the calculator when loading a saved scenario', async () => {
    const scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    render(<PerformanceCalculatorClient mode="global" />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Utiliser un exemple' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer ou partager/u }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer une copie/u }),
    );
    fireEvent.change(screen.getByLabelText('Nom du scénario'), {
      target: { value: 'Calcul à afficher' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Ouvrir mes scénarios/u }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Charger ce scénario' }),
    );

    await waitFor(() =>
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'start',
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('status', { hidden: true })).toHaveTextContent(
        'Calcul à afficher a été chargé dans le formulaire.',
      ),
    );
  });

  it('does not pretend an invalid empty scenario was saved', () => {
    render(<PerformanceCalculatorClient mode="global" />);

    fireEvent.click(
      screen.getByRole('button', { name: /Enregistrer ou partager/u }),
    );

    expect(
      screen.getByText(
        'Complétez les champs requis pour enregistrer ce calcul.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/Renseignez les dates de début et de fin/u),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Complétez les champs requis pour activer l’enregistrement et le partage avec données.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText('0 scénario enregistré pour ce calculateur.'),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: /Enregistrer sur cet appareil/u }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /Enregistrer une copie/u }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', {
        name: /Partager ce scénario avec ses données/u,
      }),
    ).toBeDisabled();
    expect(screen.queryByLabelText('Nom du scénario')).not.toBeInTheDocument();
  });

  it('loads a shared scenario from the URL fragment without removing it', () => {
    const hash = encodeScenarioHash({
      calculator: 'xirr',
      input: {
        flows: [
          {
            amount: '1234',
            date: '2026-01-01',
            id: 'investment',
            kind: 'investment',
          },
          {
            amount: '1400',
            date: '2026-03-01',
            id: 'final-value',
            kind: 'final_value',
          },
        ],
      },
      version: 1,
    });

    expect(hash).not.toBeNull();
    window.history.replaceState(
      null,
      '',
      `/calculateur-tri-portefeuille${hash}`,
    );

    render(<PerformanceCalculatorClient mode="tri" />);

    expect(screen.getByDisplayValue('1234')).toBeVisible();
    expect(screen.getByText('Scénario chargé depuis un lien')).toBeVisible();
    expect(window.location.hash).toBe(hash);

    fireEvent.change(screen.getAllByLabelText('Montant')[0]!, {
      target: { value: '1250' },
    });

    expect(
      screen.getByText('Scénario partagé modifié — non enregistré'),
    ).toBeVisible();
    expect(window.location.hash).toBe(hash);

    fireEvent.click(
      screen.getByRole('button', { name: /Retirer les données du lien/u }),
    );

    expect(window.location.hash).toBe('');
    expect(screen.getByDisplayValue('1250')).toBeVisible();
  });
});

function loadXirrScenario(
  flows: Array<{
    amount: string;
    date: string;
    id: string;
    kind: 'final_value' | 'income' | 'investment' | 'withdrawal';
  }>,
) {
  const hash = encodeScenarioHash({
    calculator: 'xirr',
    input: { flows },
    version: 1,
  });

  expect(hash).not.toBeNull();
  window.history.replaceState(null, '', `/calculateur-tri-portefeuille${hash}`);
}
