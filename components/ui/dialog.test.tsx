import { render, screen } from '@testing-library/react';
import { describe, expect, it } from '@jest/globals';

import { AlertDialog, AlertDialogContent } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';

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
    expect(scrollContainer?.className).toContain('pr-1');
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
    expect(scrollContainer?.className).toContain('pr-1');
  });
});
