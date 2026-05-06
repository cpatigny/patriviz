import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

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

    expect(
      container.querySelector('.min-\\[61\\.25rem\\]\\:hidden'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('.min-\\[61\\.25rem\\]\\:block'),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      29,
    );
  });

  it('renders admin tables directly on top of the shared table primitive', () => {
    render(
      <Table className="divide-y divide-border">
        <TableHeader>
          <TableRow>
            <TableHead className="px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Nom
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="[&_tr]:border-border bg-transparent">
          <TableRow className="border-border">
            <TableCell className="px-6 py-4">Owner</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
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

    expect(
      screen.getByText('owner@example.com').closest('[data-slot]'),
    ).toHaveAttribute('data-slot', 'accordion-item');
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
