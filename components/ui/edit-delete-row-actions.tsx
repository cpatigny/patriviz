'use client';

import { Pencil, Trash2 } from 'lucide-react';

import {
  InlineRowActionButton,
  InlineRowActionGroup,
  RowActionsMenu,
  RowActionsMenuItem,
} from '@/components/ui/row-actions';

type EditDeleteRowActionsProps = {
  deleteLabel: string;
  editLabel: string;
  layout: 'inline' | 'menu';
  menuLabel: string;
  onDelete: () => void;
  onEdit: () => void;
};

/**
 * Shared compact edit/delete controls for tabular account rows.
 *
 * @param props Labels, layout mode, and edit/delete callbacks.
 * @returns Menu or inline icon buttons for row mutations.
 */
export function EditDeleteRowActions({
  deleteLabel,
  editLabel,
  layout,
  menuLabel,
  onDelete,
  onEdit,
}: EditDeleteRowActionsProps) {
  if (layout === 'menu') {
    return (
      <RowActionsMenu label={menuLabel}>
        <RowActionsMenuItem
          icon={<Pencil aria-hidden="true" />}
          onClick={onEdit}
        >
          Modifier
        </RowActionsMenuItem>
        <RowActionsMenuItem
          icon={<Trash2 aria-hidden="true" />}
          variant="destructive"
          onClick={onDelete}
        >
          Supprimer
        </RowActionsMenuItem>
      </RowActionsMenu>
    );
  }

  return (
    <InlineRowActionGroup>
      <InlineRowActionButton label={editLabel} onClick={onEdit}>
        <Pencil aria-hidden="true" />
      </InlineRowActionButton>
      <InlineRowActionButton
        label={deleteLabel}
        variant="destructive"
        onClick={onDelete}
      >
        <Trash2 aria-hidden="true" />
      </InlineRowActionButton>
    </InlineRowActionGroup>
  );
}
