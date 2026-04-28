import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { AdminPageHeader } from './admin-page-header';
import {
  AdminTable,
  AdminTableBody,
  AdminTableCell,
  AdminTableHead,
  AdminTableHeader,
  AdminTableRow,
} from './admin-table';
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

    expect(screen.getByText('Administration')).toHaveAttribute(
      'data-slot',
      'card-label',
    );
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

    expect(screen.getByText('Comptes')).toHaveAttribute(
      'data-slot',
      'card-label',
    );
    expect(screen.getByText('Identités persistées')).toHaveAttribute(
      'data-slot',
      'card-title',
    );
    expect(screen.getByText('Description de test')).toHaveAttribute(
      'data-slot',
      'card-description',
    );
    expect(screen.getByText('2 comptes')).toBeInTheDocument();
    expect(screen.getByText('Aucune ligne.')).toBeInTheDocument();
  });

  it('renders the shared admin table wrappers on top of the shadcn primitive', () => {
    render(
      <AdminTable>
        <AdminTableHeader>
          <AdminTableRow>
            <AdminTableHead>Nom</AdminTableHead>
          </AdminTableRow>
        </AdminTableHeader>
        <AdminTableBody>
          <AdminTableRow>
            <AdminTableCell>Owner</AdminTableCell>
          </AdminTableRow>
        </AdminTableBody>
      </AdminTable>,
    );

    expect(screen.getByText('Nom')).toHaveAttribute('data-slot', 'table-head');
    expect(screen.getByText('Nom').className).toContain(
      'text-muted-foreground',
    );
    expect(screen.getByText('Owner')).toHaveAttribute(
      'data-slot',
      'table-cell',
    );
    expect(screen.getByText('Owner').className).toContain('px-6');
  });
});
