'use client';

import { useActionState, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { FileCheck2 } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Checkbox } from '@/components/ui/checkbox';
import { APP_ROUTES } from '@/lib/constants/routes';

import {
  acceptCombinedLegalDocumentsAction,
  acceptGlobalLegalDocumentsAction,
  acceptSubscriptionLegalDocumentsAction,
  type AcceptLegalDocumentsState,
} from './legal-acceptance-gate-actions';

const INITIAL_ACCEPTANCE_STATE: AcceptLegalDocumentsState = {
  acceptedError: null,
  message: null,
  status: 'idle',
};

const LEGAL_ACCEPTANCE_GATE_COPY = {
  combinedInitial: {
    description:
      "Avant d'accéder à votre abonnement Patriviz, confirmez votre acceptation des documents légaux actuellement publiés.",
    title: 'Acceptation requise',
  },
  combinedUpdate: {
    description:
      'Pour continuer à utiliser votre abonnement Patriviz, confirmez votre acceptation des documents légaux actuellement publiés.',
    title: 'Documents légaux mis à jour',
  },
  globalInitial: {
    description:
      "Avant d'accéder à Patriviz, confirmez votre acceptation des documents légaux actuellement publiés.",
    title: 'Acceptation requise',
  },
  globalUpdate: {
    description:
      'Pour continuer à utiliser Patriviz, confirmez votre acceptation des documents légaux actuellement publiés.',
    title: 'Documents légaux mis à jour',
  },
  subscriptionInitial: {
    description:
      "Avant d'accéder à votre abonnement Patriviz, confirmez votre acceptation des documents légaux d'abonnement actuellement publiés.",
    title: "Acceptation des documents d'abonnement requise",
  },
  subscriptionUpdate: {
    description:
      "Pour continuer à utiliser votre abonnement Patriviz, confirmez votre acceptation des documents légaux d'abonnement actuellement publiés.",
    title: "Documents d'abonnement mis à jour",
  },
} as const;

type LegalAcceptanceMode = 'initial' | 'update';

type LegalAcceptanceGateProps =
  | {
      globalMode: LegalAcceptanceMode;
      scope: 'global';
      subscriptionMode?: never;
    }
  | {
      globalMode?: never;
      scope: 'subscription';
      subscriptionMode: LegalAcceptanceMode;
    }
  | {
      globalMode: LegalAcceptanceMode;
      scope: 'combined';
      subscriptionMode: LegalAcceptanceMode;
    };

type LegalDocumentLink = {
  href: string;
  label: string;
};

/**
 * Blocks protected app content until the authenticated user accepts the current
 * legal documents required for their free or paid Patriviz access.
 *
 * @param props Acceptance context used to distinguish global, subscription, and
 * combined legal updates.
 * @returns Protected app legal acceptance gate.
 */
export function LegalAcceptanceGate(props: LegalAcceptanceGateProps) {
  return <LegalAcceptanceGateForm key={getGateKey(props)} {...props} />;
}

function LegalAcceptanceGateForm(props: LegalAcceptanceGateProps) {
  const [hasAcceptedDocuments, setHasAcceptedDocuments] = useState(false);
  const gateConfig = getLegalAcceptanceGateConfig(props);
  const [state, formAction, isPending] = useActionState(
    gateConfig.action,
    INITIAL_ACCEPTANCE_STATE,
  );
  const hasAcceptedError =
    state.status === 'error' && Boolean(state.acceptedError);

  return (
    <section className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-3xl items-center px-4 py-10 sm:px-6 lg:px-10">
      <div className="w-full space-y-7 rounded-[1.5rem] border border-border bg-card px-5 py-6 shadow-sm sm:px-7 sm:py-8">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-3">
            <p className="text-accent text-xs font-semibold uppercase tracking-[0.18em]">
              Documents légaux
            </p>
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {gateConfig.copy.title}
              </h1>
              <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
                {gateConfig.copy.description}
              </p>
            </div>
          </div>
          <span className="mt-1 inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-background text-accent dark:bg-muted/60">
            <FileCheck2 aria-hidden="true" className="size-5" />
          </span>
        </div>

        <form action={formAction} className="space-y-5">
          <div className="rounded-[1rem] border border-border bg-background/70 px-4 py-4 dark:bg-muted/35">
            <label className="flex items-start gap-3 text-sm leading-6 text-foreground">
              <Checkbox
                aria-describedby={
                  hasAcceptedError ? 'legal-acceptance-error' : undefined
                }
                aria-invalid={hasAcceptedError}
                checked={hasAcceptedDocuments}
                className="mt-1"
                name={gateConfig.checkboxName}
                onCheckedChange={(checked) =>
                  setHasAcceptedDocuments(checked === true)
                }
              />
              <span>
                {"J'ai lu et j'accepte"} {gateConfig.documentIntro}{' '}
                <LegalDocumentLinks documents={gateConfig.documents} /> de
                Patriviz.
              </span>
            </label>
          </div>

          {state.message ? (
            <p
              className={
                state.status === 'error'
                  ? 'text-app-danger-text text-sm'
                  : 'text-muted-foreground text-sm'
              }
              id={hasAcceptedError ? 'legal-acceptance-error' : undefined}
            >
              {state.acceptedError ?? state.message}
            </p>
          ) : null}

          <ActionButton
            className="w-full sm:w-auto"
            disabled={!hasAcceptedDocuments || isPending}
            iconStart={<FileCheck2 aria-hidden="true" className="size-4" />}
            type="submit"
            variant="primary"
          >
            Confirmer et accéder à Patriviz
          </ActionButton>
        </form>
        <p className="text-sm leading-6 text-muted-foreground">
          Si vous avez un abonnement, votre droit de rétractation reste
          accessible pendant cette mise à jour.{' '}
          <LegalGateLink href={APP_ROUTES.settingsWithdrawal}>
            Exercer mon droit de rétractation
          </LegalGateLink>
        </p>
      </div>
    </section>
  );
}

function getLegalAcceptanceGateConfig(props: LegalAcceptanceGateProps) {
  if (props.scope === 'combined') {
    const isUpdate =
      props.globalMode === 'update' || props.subscriptionMode === 'update';

    return {
      action: acceptCombinedLegalDocumentsAction,
      checkboxName: 'acceptedCombinedLegalDocuments',
      copy: LEGAL_ACCEPTANCE_GATE_COPY[
        isUpdate ? 'combinedUpdate' : 'combinedInitial'
      ],
      documentIntro: 'les documents légaux suivants :',
      documents: getPaidLegalDocuments(),
    };
  }

  if (props.scope === 'subscription') {
    return {
      action: acceptSubscriptionLegalDocumentsAction,
      checkboxName: 'acceptedSubscriptionLegalDocuments',
      copy: LEGAL_ACCEPTANCE_GATE_COPY[
        props.subscriptionMode === 'update'
          ? 'subscriptionUpdate'
          : 'subscriptionInitial'
      ],
      documentIntro: "les documents légaux d'abonnement suivants :",
      documents: getPaidLegalDocuments(),
    };
  }

  return {
    action: acceptGlobalLegalDocumentsAction,
    checkboxName: 'acceptedGlobalLegalDocuments',
    copy: LEGAL_ACCEPTANCE_GATE_COPY[
      props.globalMode === 'update' ? 'globalUpdate' : 'globalInitial'
    ],
    documentIntro: 'les documents légaux suivants :',
    documents: getGlobalLegalDocuments(),
  };
}

function getGlobalLegalDocuments(): LegalDocumentLink[] {
  return [
    {
      href: APP_ROUTES.terms,
      label: "Conditions générales d'utilisation",
    },
    {
      href: APP_ROUTES.privacy,
      label: 'Politique de confidentialité',
    },
  ];
}

function getPaidLegalDocuments(): LegalDocumentLink[] {
  return [
    {
      href: APP_ROUTES.subscriptionTerms,
      label: 'Conditions générales de vente',
    },
    ...getGlobalLegalDocuments(),
  ];
}

function LegalDocumentLinks({ documents }: { documents: LegalDocumentLink[] }) {
  return (
    <>
      {documents.map((document, index) => (
        <span key={document.href}>
          {index > 0 ? getDocumentSeparator(index, documents.length) : null}
          <LegalGateLink href={document.href}>{document.label}</LegalGateLink>
        </span>
      ))}
    </>
  );
}

function getDocumentSeparator(index: number, total: number) {
  return index === total - 1 ? ' et la ' : ', les ';
}

function getGateKey(props: LegalAcceptanceGateProps) {
  if (props.scope === 'combined') {
    return `combined:${props.globalMode}:${props.subscriptionMode}`;
  }

  if (props.scope === 'subscription') {
    return `subscription:${props.subscriptionMode}`;
  }

  return `global:${props.globalMode}`;
}

function LegalGateLink({
  children,
  href,
}: {
  children: ReactNode;
  href: string;
}) {
  return (
    <Link
      className="font-medium text-foreground underline underline-offset-4 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      href={href}
    >
      {children}
    </Link>
  );
}
