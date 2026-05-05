'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { Plus } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { CardLabel } from '@/components/ui/card-label';
import { cn } from '@/lib/utils';

import { AddAllowlistEntryForm } from './add-allowlist-entry-form';

/**
 * Client-side dialog trigger and container for the allowlist add form.
 */
export function AddAllowlistEntryDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className={cn(
          buttonVariants({ size: 'lg' }),
          'h-11 rounded-xl bg-white text-zinc-950 hover:bg-[#e3e7ec] focus-visible:ring-white/20',
        )}
      >
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>Ajouter une adresse</span>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <CardLabel>Ajout</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Ajouter une adresse
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-zinc-400">
            Ajoutez une nouvelle adresse à la liste des accès autorisés. L’accès
            s’appliquera aux prochaines connexions de ce compte.
          </DialogDescription>
        </DialogHeader>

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
