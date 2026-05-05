'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { Plus } from 'lucide-react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
} from '@/components/ui/dialog-form';

import { AddAllowlistEntryForm } from './add-allowlist-entry-form';

/**
 * Client-side dialog trigger and container for the allowlist add form.
 */
export function AddAllowlistEntryDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <PrimaryDialogTrigger>
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>Ajouter une adresse</span>
      </PrimaryDialogTrigger>

      <DialogContent>
        <DialogFormHeader
          label="Ajout"
          title="Ajouter une adresse"
          description="Ajoutez une nouvelle adresse à la liste des accès autorisés. L’accès s’appliquera aux prochaines connexions de ce compte."
          descriptionClassName="text-zinc-400"
        />

        <div className="mt-6">
          <AddAllowlistEntryForm
            onSuccess={() => {
              setOpen(false);
              router.refresh();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
