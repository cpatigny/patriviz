'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { Plus } from 'lucide-react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { isEmployeeSavingsPortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import { getDefaultPortfolioPositionAssetTypeForAccountKind } from '@/lib/portfolio/portfolio-position-capabilities';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

import { AddPortfolioPositionForm } from './add-portfolio-position-form';
import { type PortfolioPositionFormState } from './actions';

type AddPortfolioPositionDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  onPositionCreated?:
    | ((position: NonNullable<PortfolioPositionFormState['position']>) => void)
    | undefined;
};

/**
 * Client-side dialog trigger and container for the position form.
 */
export function AddPortfolioPositionDialog({
  accountId,
  accountKind,
  onPositionCreated,
}: AddPortfolioPositionDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const copy = getAddPortfolioPositionDialogCopy(accountKind);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <PrimaryDialogTrigger>
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>{copy.triggerLabel}</span>
      </PrimaryDialogTrigger>

      <DialogContent>
        <DialogFormHeader
          label="Ajout"
          title={copy.title}
          description={copy.description}
        />

        <div className="mt-6">
          <AddPortfolioPositionForm
            initialValues={{
              accountId,
              accountKind,
              assetType:
                getDefaultPortfolioPositionAssetTypeForAccountKind(accountKind),
              bondCouponRate: '',
              bondIssuer: '',
              bondMaturityDate: '',
              bondNominalValue: '',
              cryptoCustody: '',
              cryptoNetwork: '',
              fundProvider: '',
              fundShareClass: '',
              isin: '',
              label: '',
              scpiSharePrice: '',
              scpiWithdrawalPrice: '',
              symbol: '',
            }}
            onCancel={() => setOpen(false)}
            onSuccess={(state) => {
              if (state.position) {
                onPositionCreated?.(state.position);
              }

              setOpen(false);
              router.refresh();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function getAddPortfolioPositionDialogCopy(accountKind: PortfolioAccountKind) {
  if (isEmployeeSavingsPortfolioAccountKind(accountKind)) {
    return {
      description:
        'Créez un support du plan pour pouvoir y rattacher ensuite vos versements, arbitrages, déblocages ou distributions.',
      title: 'Ajouter un support',
      triggerLabel: 'Ajouter un support',
    };
  }

  return {
    description:
      "Créez une ligne d'actif pour pouvoir y rattacher ensuite vos opérations d'ouverture, d'achat, de vente ou de revenu.",
    title: 'Ajouter une position',
    triggerLabel: 'Ajouter une position',
  };
}
