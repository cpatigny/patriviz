'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { FileCheck2 } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { APP_ROUTES } from '@/lib/constants/routes';

import {
  acceptGlobalLegalDocumentsAction,
  type AcceptGlobalLegalDocumentsState,
} from './legal-acceptance-gate-actions';

const INITIAL_ACCEPTANCE_STATE: AcceptGlobalLegalDocumentsState = {
  acceptedError: null,
  message: null,
  status: 'idle',
};

const LEGAL_ACCEPTANCE_GATE_COPY = {
  initial: {
    description:
      'Avant d’accéder à Patriviz, confirmez votre acceptation des Conditions générales d’utilisation et de la Politique de confidentialité actuellement publiées.',
    title: 'Acceptation requise',
  },
  update: {
    description:
      'Pour continuer à utiliser Patriviz, confirmez votre acceptation des Conditions générales d’utilisation et de la Politique de confidentialité actuellement publiées.',
    title: 'Mise à jour requise',
  },
} as const;

type LegalAcceptanceGateProps = {
  mode: keyof typeof LEGAL_ACCEPTANCE_GATE_COPY;
};

/**
 * Blocks protected app content until the authenticated user accepts the current
 * app-wide Terms of Use and Privacy Policy.
 *
 * @param props Acceptance context used to distinguish first access from an
 * update to previously accepted legal documents.
 * @returns Protected app legal acceptance gate.
 */
export function LegalAcceptanceGate({ mode }: LegalAcceptanceGateProps) {
  const [hasAcceptedDocuments, setHasAcceptedDocuments] = useState(false);
  const [state, formAction, isPending] = useActionState(
    acceptGlobalLegalDocumentsAction,
    INITIAL_ACCEPTANCE_STATE,
  );
  const copy = LEGAL_ACCEPTANCE_GATE_COPY[mode];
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
                {copy.title}
              </h1>
              <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
                {copy.description}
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
              <input
                aria-describedby={
                  hasAcceptedError ? 'legal-acceptance-error' : undefined
                }
                aria-invalid={hasAcceptedError}
                className="mt-1 size-4 shrink-0 accent-primary"
                checked={hasAcceptedDocuments}
                name="acceptedGlobalLegalDocuments"
                onChange={(event) =>
                  setHasAcceptedDocuments(event.currentTarget.checked)
                }
                type="checkbox"
              />
              <span>
                J’ai lu et j’accepte les{' '}
                <Link
                  className="font-medium text-foreground underline underline-offset-4 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  href={APP_ROUTES.terms}
                >
                  Conditions générales d’utilisation
                </Link>{' '}
                et la{' '}
                <Link
                  className="font-medium text-foreground underline underline-offset-4 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  href={APP_ROUTES.privacy}
                >
                  Politique de confidentialité
                </Link>{' '}
                de Patriviz.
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
      </div>
    </section>
  );
}
