import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, jest } from '@jest/globals';

import {
  InlineRowActionButton,
  InlineRowActionGroup,
  RowActionsMenu,
  RowActionsMenuItem,
} from './row-actions';

describe('row action primitives', () => {
  it('renders inline row action buttons with shared variants', () => {
    const onClick = jest.fn();

    render(
      <InlineRowActionGroup>
        <InlineRowActionButton label="Modifier Air Liquide" onClick={onClick}>
          M
        </InlineRowActionButton>
        <InlineRowActionButton
          label="Supprimer Air Liquide"
          variant="destructive"
        >
          S
        </InlineRowActionButton>
        <InlineRowActionButton label="Acheter Air Liquide" variant="positive">
          A
        </InlineRowActionButton>
      </InlineRowActionGroup>,
    );

    const editButton = screen.getByRole('button', {
      name: 'Modifier Air Liquide',
    });
    const deleteButton = screen.getByRole('button', {
      name: 'Supprimer Air Liquide',
    });
    const buyButton = screen.getByRole('button', {
      name: 'Acheter Air Liquide',
    });

    expect(editButton.className).toContain('bg-muted');
    expect(editButton.className).toContain('cursor-pointer');
    expect(deleteButton.className).toContain('bg-app-danger-surface');
    expect(buyButton.className).toContain('bg-emerald-500/10');

    fireEvent.click(editButton);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders row action menus with shared trigger and items', async () => {
    const onSelect = jest.fn();

    render(
      <RowActionsMenu label="Ouvrir les actions pour Air Liquide">
        <RowActionsMenuItem icon={<span aria-hidden="true">M</span>}>
          Modifier
        </RowActionsMenuItem>
        <RowActionsMenuItem
          icon={<span aria-hidden="true">S</span>}
          variant="destructive"
          onClick={onSelect}
        >
          Supprimer
        </RowActionsMenuItem>
      </RowActionsMenu>,
    );

    const trigger = screen.getByRole('button', {
      name: 'Ouvrir les actions pour Air Liquide',
    });

    expect(trigger.className).toContain('h-8');
    expect(trigger.className).toContain('text-zinc-400');

    fireEvent.click(trigger);

    const deleteItem = await screen.findByRole('menuitem', {
      name: 'Supprimer',
    });

    expect(deleteItem).toHaveAttribute('data-variant', 'destructive');
    fireEvent.click(deleteItem);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
