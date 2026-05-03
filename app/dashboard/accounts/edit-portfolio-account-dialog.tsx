'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { Pencil } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { CardLabel } from '@/components/ui/card-label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { AddPortfolioAccountForm } from './add-portfolio-account-form';
import { updatePortfolioAccountAction } from './actions';

type EditPortfolioAccountDialogProps = {
  account: PortfolioAccountDetail;
};

/**
 * Dialog used to edit one existing investment account.
 */
export function EditPortfolioAccountDialog({
  account,
}: EditPortfolioAccountDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <ActionButton
        type="button"
        variant="surface"
        size="compact"
        onClick={() => setOpen(true)}
        iconStart={<Pencil aria-hidden="true" className="h-4 w-4" />}
      >
        Modifier le compte
      </ActionButton>

      <DialogContent>
        <DialogHeader>
          <CardLabel>Édition</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Modifier le compte
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-muted-foreground">
            Mettez à jour le nom, le type ou l’établissement de ce compte.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6">
          <AddPortfolioAccountForm
            action={updatePortfolioAccountAction}
            initialValues={{
              accountId: account.id,
              institution: account.institution ?? '',
              kind: account.kind,
              name: account.name,
            }}
            onCancel={() => setOpen(false)}
            onSuccess={() => {
              setOpen(false);
              router.refresh();
            }}
            pendingLabel="Enregistrement..."
            submitLabel="Enregistrer"
            successMode="close"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
