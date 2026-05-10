'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { Pencil } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { DialogFormHeader } from '@/components/ui/dialog-form';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { AddPortfolioAccountForm } from './add-portfolio-account-form';
import { updatePortfolioAccountAction } from './actions';

type EditPortfolioAccountDialogProps = {
  account: PortfolioAccountDetail;
  hasLinkedData?: boolean;
};

/**
 * Dialog used to edit one existing investment account.
 */
export function EditPortfolioAccountDialog({
  account,
  hasLinkedData = false,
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
        <DialogFormHeader
          label="Édition"
          title="Modifier le compte"
          description="Mettez à jour le nom, le type ou l’établissement de ce compte."
        />

        <div className="mt-6">
          <AddPortfolioAccountForm
            action={updatePortfolioAccountAction}
            initialValues={{
              accountId: account.id,
              kindLocked: hasLinkedData,
              institution: account.institution ?? '',
              kind: account.kind,
              name: account.name,
              openedAt: formatDateInputValue(account.openedAt),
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

function formatDateInputValue(date: Date | null) {
  return date ? date.toISOString().slice(0, 10) : '';
}
