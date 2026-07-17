'use client';

/**
 * @fileoverview Small client-side wrappers for consent-gated public analytics
 * actions.
 */

import type * as React from 'react';
import Link from 'next/link';

import { ActionLink } from '@/components/ui/action';
import {
  ANALYTICS_EVENTS,
  type AnalyticsCalculatorType,
  type AnalyticsPublicAction,
  type AnalyticsSource,
  captureAnalyticsEvent,
} from '@/lib/analytics/client';

type PublicActionAnalyticsProps = {
  action: AnalyticsPublicAction;
  calculatorType?: AnalyticsCalculatorType | undefined;
  destinationPathname?: string | undefined;
  pathname: string;
  source: AnalyticsSource;
};

type AnalyticsActionLinkProps = Omit<
  React.ComponentProps<typeof Link>,
  'onClick'
> &
  PublicActionAnalyticsProps & {
    onClick?: React.MouseEventHandler<HTMLAnchorElement> | undefined;
  };

type AnalyticsActionButtonProps = Omit<
  React.ComponentProps<'button'>,
  'onClick'
> &
  PublicActionAnalyticsProps & {
    onClick?: React.MouseEventHandler<HTMLButtonElement> | undefined;
  };

type AnalyticsTrackedActionLinkProps = Omit<
  React.ComponentProps<typeof ActionLink>,
  'onClick'
> &
  PublicActionAnalyticsProps & {
    onClick?: React.MouseEventHandler<HTMLAnchorElement> | undefined;
  };

/**
 * Captures one public CTA click without user-provided content.
 *
 * @param props Strict action metadata.
 */
export function capturePublicAction({
  action,
  calculatorType,
  destinationPathname,
  pathname,
  source,
}: PublicActionAnalyticsProps) {
  const props = {
    action,
    pathname,
    source,
    ...(calculatorType ? { calculator_type: calculatorType } : {}),
    ...(destinationPathname
      ? { destination_pathname: destinationPathname }
      : {}),
  };

  captureAnalyticsEvent(ANALYTICS_EVENTS.publicActionClicked, {
    ...props,
  });
}

/**
 * Link wrapper for public pages that captures only enum metadata.
 *
 * @param props Link props and strict analytics metadata.
 * @returns A tracked Next.js link.
 */
export function AnalyticsActionLink({
  action,
  calculatorType,
  destinationPathname,
  onClick,
  pathname,
  source,
  ...props
}: AnalyticsActionLinkProps) {
  return (
    <Link
      {...props}
      onClick={(event) => {
        capturePublicAction({
          action,
          calculatorType,
          destinationPathname,
          pathname,
          source,
        });
        onClick?.(event);
      }}
    />
  );
}

/**
 * Styled public CTA link with the shared action visual treatment.
 *
 * @param props ActionLink props and strict analytics metadata.
 * @returns A tracked shared action link.
 */
export function AnalyticsTrackedActionLink({
  action,
  calculatorType,
  destinationPathname,
  onClick,
  pathname,
  source,
  ...props
}: AnalyticsTrackedActionLinkProps) {
  return (
    <ActionLink
      {...props}
      onClick={(event) => {
        capturePublicAction({
          action,
          calculatorType,
          destinationPathname,
          pathname,
          source,
        });
        onClick?.(event);
      }}
    />
  );
}

/**
 * Button wrapper for public pages that captures only enum metadata.
 *
 * @param props Button props and strict analytics metadata.
 * @returns A tracked button.
 */
export function AnalyticsActionButton({
  action,
  calculatorType,
  destinationPathname,
  onClick,
  pathname,
  source,
  ...props
}: AnalyticsActionButtonProps) {
  return (
    <button
      {...props}
      onClick={(event) => {
        capturePublicAction({
          action,
          calculatorType,
          destinationPathname,
          pathname,
          source,
        });
        onClick?.(event);
      }}
    />
  );
}
