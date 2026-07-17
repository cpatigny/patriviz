'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

import { Pencil } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import {
  Dialog,
  DialogContent,
  usePersistentDialogState,
} from '@/components/ui/dialog';
import { DialogFormHeader } from '@/components/ui/dialog-form';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { updatePortfolioAccountAction } from './actions';

const AddPortfolioAccountForm = dynamic(
  () =>
    import('./add-portfolio-account-form').then(
      (module) => module.AddPortfolioAccountForm,
    ),
  {
    loading: () => <PortfolioAccountFormLoading />,
  },
);

export type EditPortfolioAccountDialogProps = {
  account: PortfolioAccountDetail;
  earliestHistoricalDataDate?: Date | null;
  hasLinkedData?: boolean;
  presentation?: 'button' | 'menuItem';
};

/**
 * Dialog used to edit one existing investment account.
 */
export function EditPortfolioAccountDialog({
  account,
  earliestHistoricalDataDate = null,
  hasLinkedData = false,
  presentation = 'button',
}: EditPortfolioAccountDialogProps) {
  const { refresh } = useRouter();
  const [formKey, setFormKey] = useState(0);
  const { open, renderContent, setOpen } = usePersistentDialogState();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);

    if (nextOpen) {
      setFormKey((currentKey) => currentKey + 1);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {presentation === 'menuItem' ? (
        <DropdownMenuItem onClick={() => setOpen(true)}>
          <Pencil aria-hidden="true" className="h-4 w-4" />
          <span>Modifier le compte</span>
        </DropdownMenuItem>
      ) : (
        <ActionButton
          type="button"
          variant="surface"
          size="compact"
          onClick={() => setOpen(true)}
          iconStart={<Pencil aria-hidden="true" className="h-4 w-4" />}
        >
          Modifier le compte
        </ActionButton>
      )}

      <DialogContent>
        <DialogFormHeader
          label="Édition"
          title="Modifier le compte"
          description="Mettez à jour le nom, le type ou l’établissement de ce compte."
        />

        {renderContent ? (
          <div className="mt-6">
            <AddPortfolioAccountForm
              key={formKey}
              action={updatePortfolioAccountAction}
              initialValues={getPortfolioAccountFormInitialValues(
                account,
                earliestHistoricalDataDate,
                hasLinkedData,
              )}
              onCancel={() => setOpen(false)}
              onSuccess={() => {
                setOpen(false);
                refresh();
              }}
              pendingLabel="Enregistrement…"
              submitLabel="Enregistrer"
              successMode="close"
            />
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function getPortfolioAccountFormInitialValues(
  account: PortfolioAccountDetail,
  earliestHistoricalDataDate: Date | null,
  hasLinkedData: boolean,
) {
  return {
    accountId: account.id,
    earliestHistoricalDataDate: formatDateInputValue(
      earliestHistoricalDataDate,
    ),
    kindLocked: hasLinkedData,
    institution: account.institution ?? '',
    kind: account.kind,
    name: account.name,
    openedAt: formatDateInputValue(account.openedAt),
    ...getPortfolioTermDepositFormInitialValues(account.termDepositContract),
  };
}

function getPortfolioTermDepositFormInitialValues(
  contract: PortfolioAccountDetail['termDepositContract'],
) {
  if (!contract) {
    return {};
  }

  return {
    termDepositAnnualGrossRate: formatRateInputValue(
      contract.annualGrossRateBps,
    ),
    termDepositEarlyWithdrawalTerms: contract.earlyWithdrawalTerms ?? '',
    termDepositInterestPaymentDetails: contract.interestPaymentDetails ?? '',
    termDepositInterestPaymentFrequency: contract.interestPaymentFrequency,
    termDepositMaturityDate: formatDateInputValue(contract.maturityDate),
    termDepositPrincipalAmount: contract.principalAmount,
  };
}

function PortfolioAccountFormLoading() {
  return (
    <div className="mt-6 space-y-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-40" />
    </div>
  );
}

function formatDateInputValue(date: Date | null) {
  return date ? date.toISOString().slice(0, 10) : '';
}

function formatRateInputValue(rateBps: number | null | undefined) {
  if (!rateBps) {
    return '';
  }

  return String(rateBps / 100).replace('.', ',');
}
