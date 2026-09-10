import { render, screen, within } from '@testing-library/react';
import { CalculatorWorkspace } from './calculator-workspace';

it('keeps supplied controls and results in separately navigable regions', () => {
  render(
    <CalculatorWorkspace
      form={<button>Modifier les données</button>}
      result={<p>Non calculable : valeur manquante</p>}
    />,
  );
  const form = screen.getByRole('region', { name: 'Vos données' });
  const result = screen.getByRole('region', { name: 'Vos résultats' });
  expect(within(form).getByRole('button')).toHaveAccessibleName(
    'Modifier les données',
  );
  expect(
    within(result).getByText('Non calculable : valeur manquante'),
  ).toBeVisible();
  expect(
    form.compareDocumentPosition(result) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  const jump = screen.getByRole('link', { name: 'Voir les résultats' });
  expect(jump).toHaveAttribute('href', `#${result.id}`);
  expect(result).toHaveAttribute('tabindex', '-1');
});
