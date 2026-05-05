'use client';

import { useState } from 'react';

/**
 * Manages the common edit/delete disclosure state used by history row actions.
 *
 * @returns Open state and setters for edit and delete dialogs.
 */
export function useEditDeleteRowActionDisclosures() {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  return {
    deleteOpen,
    editOpen,
    setDeleteOpen,
    setEditOpen,
  };
}

/**
 * Manages the edit/archive/delete disclosure state used by position row
 * actions.
 *
 * @returns Open state and setters for position management dialogs.
 */
export function usePositionRowActionDisclosures() {
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  return {
    archiveOpen,
    deleteOpen,
    editOpen,
    setArchiveOpen,
    setDeleteOpen,
    setEditOpen,
  };
}
