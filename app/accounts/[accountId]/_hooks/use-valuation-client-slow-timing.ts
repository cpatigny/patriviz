'use client';

/**
 * @fileoverview Client-side slow-path timing diagnostics for valuation
 * mutations.
 */

import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';

import {
  VALUATION_CLIENT_SLOW_LOG_ENDPOINT,
  VALUATION_CLIENT_SLOW_LOG_THRESHOLD_MS,
  type ValuationClientSlowLogPayload,
} from '@/lib/observability/valuation-client-slow-log';

type ValuationClientTimingOperation = 'create' | 'delete' | 'update';
type ValuationClientTimingStatus = 'error' | 'idle' | 'success';

type TimingMarks = {
  closeRequestedAt?: number | undefined;
  optimisticEndedAt?: number | undefined;
  optimisticStartedAt?: number | undefined;
  onSuccessAt?: number | undefined;
  pendingEndedAt?: number | undefined;
  pendingStartedAt?: number | undefined;
  refreshStartedAt?: number | undefined;
  submitAt: number;
  successStateSeenAt?: number | undefined;
};

/**
 * Tracks valuation mutation client lifecycle timings and reports only slow
 * samples through a privacy-safe same-origin endpoint.
 *
 * @param operation Valuation mutation kind being tracked.
 * @param pending Whether the underlying action is pending.
 * @param status Current action-state status.
 * @returns Marker callbacks to place around local success handling.
 */
export function useValuationClientSlowTiming(
  operation: ValuationClientTimingOperation,
  pending: boolean,
  status: ValuationClientTimingStatus,
) {
  const marksRef = useRef<TimingMarks | null>(null);
  const sentRef = useRef(false);

  const markSubmit = useCallback(() => {
    marksRef.current = {
      submitAt: getNow(),
    };
    sentRef.current = false;
  }, []);

  const markOnSuccess = useCallback(() => {
    const marks = marksRef.current;

    if (marks) {
      marks.onSuccessAt = getNow();
    }
  }, []);

  const markOptimisticStart = useCallback(() => {
    const marks = marksRef.current;

    if (marks) {
      marks.optimisticStartedAt = getNow();
    }
  }, []);

  const markOptimisticEnd = useCallback(() => {
    const marks = marksRef.current;

    if (marks) {
      marks.optimisticEndedAt = getNow();
    }
  }, []);

  const markCloseRequested = useCallback(() => {
    const marks = marksRef.current;

    if (marks) {
      marks.closeRequestedAt = getNow();
    }
  }, []);

  const markRefreshStarted = useCallback(() => {
    const marks = marksRef.current;

    if (!marks) {
      return;
    }

    marks.refreshStartedAt = getNow();
    sendIfSlow({
      marks,
      operation,
      outcome: 'success',
      sentRef,
    });
  }, [operation]);

  useEffect(() => {
    const marks = marksRef.current;

    if (!marks) {
      return;
    }

    if (pending && marks.pendingStartedAt === undefined) {
      marks.pendingStartedAt = getNow();
      return;
    }

    if (
      !pending &&
      marks.pendingStartedAt !== undefined &&
      marks.pendingEndedAt === undefined
    ) {
      marks.pendingEndedAt = getNow();
    }
  }, [pending]);

  useEffect(() => {
    const marks = marksRef.current;

    if (
      marks &&
      status === 'success' &&
      marks.successStateSeenAt === undefined
    ) {
      marks.successStateSeenAt = getNow();
    }
  }, [status]);

  useEffect(() => {
    function handlePageHide() {
      const marks = marksRef.current;

      if (!marks || sentRef.current || marks.successStateSeenAt !== undefined) {
        return;
      }

      sendIfSlow({
        marks,
        operation,
        outcome: 'pagehide_pending',
        sentRef,
      });
    }

    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [operation]);

  return {
    markCloseRequested,
    markOnSuccess,
    markOptimisticEnd,
    markOptimisticStart,
    markRefreshStarted,
    markSubmit,
  };
}

export type ValuationClientSlowTimingControls = ReturnType<
  typeof useValuationClientSlowTiming
>;

function sendIfSlow({
  marks,
  operation,
  outcome,
  sentRef,
}: {
  marks: TimingMarks;
  operation: ValuationClientTimingOperation;
  outcome: ValuationClientSlowLogPayload['outcome'];
  sentRef: MutableRefObject<boolean>;
}) {
  const totalMs = getDuration(marks.submitAt, getNow());

  if (sentRef.current || totalMs < VALUATION_CLIENT_SLOW_LOG_THRESHOLD_MS) {
    return;
  }

  sentRef.current = true;
  sendTimingPayload({
    operation,
    outcome,
    ...getClientContextFields(),
    timings: {
      closeRequestToRefreshMs: getOptionalDuration(
        marks.closeRequestedAt,
        marks.refreshStartedAt,
      ),
      optimisticMs: getOptionalDuration(
        marks.optimisticStartedAt,
        marks.optimisticEndedAt,
      ),
      pendingDurationMs: getOptionalDuration(
        marks.pendingStartedAt,
        marks.pendingEndedAt,
      ),
      submitToCloseRequestMs: getOptionalDuration(
        marks.submitAt,
        marks.closeRequestedAt,
      ),
      submitToOnSuccessMs: getOptionalDuration(
        marks.submitAt,
        marks.onSuccessAt,
      ),
      submitToPendingMs: getOptionalDuration(
        marks.submitAt,
        marks.pendingStartedAt,
      ),
      submitToRefreshMs: getOptionalDuration(
        marks.submitAt,
        marks.refreshStartedAt,
      ),
      submitToSuccessStateMs: getOptionalDuration(
        marks.submitAt,
        marks.successStateSeenAt,
      ),
      totalMs,
    },
  });
}

function sendTimingPayload(payload: ValuationClientSlowLogPayload) {
  const body = JSON.stringify(payload);

  if (navigator.sendBeacon) {
    const sent = navigator.sendBeacon(
      VALUATION_CLIENT_SLOW_LOG_ENDPOINT,
      new Blob([body], { type: 'application/json' }),
    );

    if (sent) {
      return;
    }
  }

  void fetch(VALUATION_CLIENT_SLOW_LOG_ENDPOINT, {
    body,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
    },
    keepalive: true,
    method: 'POST',
  });
}

function getClientContextFields() {
  const connection = getNavigatorConnection();

  return {
    connectionEffectiveType: connection?.effectiveType,
    documentHidden: document.hidden,
    focused: document.hasFocus(),
    visibilityState: document.visibilityState,
  };
}

function getNavigatorConnection() {
  return (
    navigator as Navigator & {
      connection?: { effectiveType?: string | undefined } | undefined;
    }
  ).connection;
}

function getOptionalDuration(
  startedAt: number | undefined,
  endedAt: number | undefined,
) {
  return startedAt === undefined || endedAt === undefined
    ? undefined
    : getDuration(startedAt, endedAt);
}

function getDuration(startedAt: number, endedAt: number) {
  return Math.max(0, Math.round(endedAt - startedAt));
}

function getNow() {
  return performance.now();
}
