import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { AdminPageHeader } from './admin-page-header';
import { AdminTableLoadingSkeleton } from './admin-loading-skeleton';
import {
  AdminResponsiveDataRow,
  AdminResponsiveList,
  AdminResponsiveListItem,
} from './admin-responsive-list';
import { AdminTableCard } from './admin-table-card';

describe('admin shared components', () => {
  it('renders the shared admin page header', () => {
    render(
      <AdminPageHeader
        eyebrow="Administration"
        title="Centre d’administration"
        description="Description admin"
        actions={<button type="button">Retour</button>}
      />,
    );

    expect(screen.getByText('Administration')).toBeVisible();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Centre d’administration',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Description admin')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retour' })).toBeInTheDocument();
  });

  it('renders the shared admin table card header and empty state', () => {
    render(
      <AdminTableCard
        eyebrow="Comptes"
        title="Identités persistées"
        description="Description de test"
        emptyMessage="Aucune ligne."
        actions={<span>2 comptes</span>}
      />,
    );

    expect(screen.getByText('Comptes')).toBeVisible();
    expect(screen.getByText('Identités persistées')).toBeVisible();
    expect(screen.getByText('Description de test')).toBeVisible();
    expect(screen.getByText('2 comptes')).toBeInTheDocument();
    expect(screen.getByText('Aucune ligne.')).toBeInTheDocument();
  });

  it('renders the shared admin table loading skeleton', () => {
    const { container } = render(
      <AdminTableLoadingSkeleton
        actionWidths={['w-24', 'w-44']}
        columnWidths={['28%', '30%', '15%', '15%', '12%']}
        desktopShowFromClassName="min-[61.25rem]:block"
        mobileHideFromClassName="min-[61.25rem]:hidden"
        rows={2}
      />,
    );

    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      29,
    );
  });

  it('renders the shared responsive admin list wrappers', () => {
    render(
      <AdminResponsiveList>
        <AdminResponsiveListItem
          value="entry-1"
          summary={
            <div>
              <p>owner@example.com</p>
              <p>Owner</p>
            </div>
          }
          actions={<button type="button">Supprimer</button>}
          detailLabel="Détails du compte"
          details={
            <>
              <AdminResponsiveDataRow label="Rôle">
                Administrateur
              </AdminResponsiveDataRow>
              <AdminResponsiveDataRow label="Accès">
                Bootstrap
              </AdminResponsiveDataRow>
            </>
          }
        />
      </AdminResponsiveList>,
    );

    expect(screen.getByText('owner@example.com')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Détails du compte' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Détails du compte' }));

    expect(screen.getByText('Rôle')).toBeInTheDocument();
    expect(screen.getByText('Administrateur')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Supprimer' }),
    ).toBeInTheDocument();
  });
});
