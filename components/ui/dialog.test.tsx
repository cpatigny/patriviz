import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, jest } from '@jest/globals';

import { AlertDialog, AlertDialogContent } from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  usePersistentDialogState,
} from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
  SecondaryDialogTrigger,
} from '@/components/ui/dialog-form';

describe('dialog primitives', () => {
  it('keeps shared dialog content scrollable on short viewports', () => {
    render(
      <Dialog open>
        <DialogContent>Contenu</DialogContent>
      </Dialog>,
    );

    const dialog = screen.getByRole('dialog');
    const scrollContainer = document.querySelector('.dialog-scrollbar');

    expect(dialog.className).toContain('max-h-[calc(100dvh-2rem)]');
    expect(dialog.className).toContain('overflow-hidden');
    expect(dialog.className).toContain('overscroll-contain');
    expect(dialog.className).toContain('px-0.5');
    expect(dialog.className).toContain('py-5');
    expect(scrollContainer).not.toBeNull();
    expect(scrollContainer?.className).toContain('overflow-y-auto');
    expect(scrollContainer?.className).toContain('px-[1.375rem]');
    expect(scrollContainer?.className).toContain('py-1');
    expect(scrollContainer?.className).not.toContain('pr-1');
  });

  it('keeps alert dialog content scrollable on short viewports', () => {
    render(
      <AlertDialog open>
        <AlertDialogContent>Confirmation</AlertDialogContent>
      </AlertDialog>,
    );

    const dialog = screen.getByRole('alertdialog');
    const scrollContainer = document.querySelector('.dialog-scrollbar');

    expect(dialog.className).toContain('max-h-[calc(100dvh-2rem)]');
    expect(dialog.className).toContain('overflow-hidden');
    expect(dialog.className).toContain('overscroll-contain');
    expect(dialog.className).toContain('px-0.5');
    expect(dialog.className).toContain('py-5');
    expect(scrollContainer).not.toBeNull();
    expect(scrollContainer?.className).toContain('overflow-y-auto');
    expect(scrollContainer?.className).toContain('px-[1.375rem]');
    expect(scrollContainer?.className).toContain('py-1');
    expect(scrollContainer?.className).not.toContain('pr-1');
  });

  it('dismisses shared form dialogs on outside click by default', () => {
    const onOpenChange = jest.fn();

    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>Contenu</DialogContent>
      </Dialog>,
    );

    const backdrop = document.querySelector('[data-slot="dialog-backdrop"]');

    expect(backdrop).not.toBeNull();

    fireEvent.click(backdrop as Element);

    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });

  it('keeps shared form dialogs open on outside click when pointer dismissal is disabled', () => {
    const onOpenChange = jest.fn();

    render(
      <Dialog open onOpenChange={onOpenChange} disablePointerDismissal>
        <DialogContent>Contenu</DialogContent>
      </Dialog>,
    );

    const backdrop = document.querySelector('[data-slot="dialog-backdrop"]');

    expect(backdrop).not.toBeNull();

    fireEvent.click(backdrop as Element);

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('renders shared form-dialog headers and primary triggers', () => {
    render(
      <Dialog open>
        <PrimaryDialogTrigger>Ajouter</PrimaryDialogTrigger>
        <DialogContent>
          <DialogFormHeader
            label="Ajout"
            title="Ajouter une donnée"
            description="Description du formulaire"
          />
        </DialogContent>
      </Dialog>,
    );

    const trigger = document.querySelector('[data-base-ui-click-trigger]');
    const title = screen.getByRole('heading', {
      name: 'Ajouter une donnée',
    });

    expect(trigger).not.toBeNull();
    expect(trigger?.className).toContain(
      'bg-[var(--app-action-primary-surface)]',
    );
    expect(trigger?.className).toContain(
      'text-[var(--app-action-primary-text)]',
    );
    expect(screen.getByText('Ajout')).toHaveAttribute(
      'data-slot',
      'card-label',
    );
    expect(title.className).toContain('text-xl');
    expect(screen.getByText('Description du formulaire').className).toContain(
      'text-muted-foreground',
    );
  });

  it('renders secondary form-dialog triggers without primary styling', () => {
    render(
      <Dialog open>
        <SecondaryDialogTrigger>Ajouter un arbitrage</SecondaryDialogTrigger>
      </Dialog>,
    );

    const trigger = document.querySelector('[data-base-ui-click-trigger]');

    expect(trigger).not.toBeNull();
    expect(trigger?.className).toContain('border-app-border');
    expect(trigger?.className).toContain('bg-card/80');
    expect(trigger?.className).not.toContain('bg-white');
  });

  it('keeps lazy dialog children rendered after the first open', () => {
    function PersistentContentProbe() {
      const { open, renderContent, setOpen } = usePersistentDialogState();

      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Ouvrir
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Fermer
          </button>
          <span>{open ? 'Ouvert' : 'Fermé'}</span>
          {renderContent ? <div>Formulaire monté</div> : null}
        </>
      );
    }

    render(<PersistentContentProbe />);

    expect(screen.queryByText('Formulaire monté')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir' }));

    expect(screen.getByText('Formulaire monté')).toBeInTheDocument();
    expect(screen.getByText('Ouvert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));

    expect(screen.getByText('Formulaire monté')).toBeInTheDocument();
    expect(screen.getByText('Fermé')).toBeInTheDocument();
  });
});
