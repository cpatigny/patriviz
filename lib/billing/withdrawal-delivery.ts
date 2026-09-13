/**
 * @fileoverview Coordinates one fenced withdrawal receipt email attempt.
 */

import 'server-only';
import type { WithdrawalReceiptEmail } from '@/lib/types/withdrawal';

import {
  claimWithdrawalReceiptEmail,
  completeWithdrawalReceiptEmail,
} from './withdrawal-repository';
import {
  sendWithdrawalReceiptEmail,
  type WithdrawalEmailResult,
} from './withdrawal-email';

type Identity = { profileId: string; userId: string };
type ClaimedReceipt = WithdrawalReceiptEmail & {
  emailClaimToken: string | null;
};
type Dependencies = {
  claim: (identity: Identity, id: string) => Promise<ClaimedReceipt | null>;
  send: (receipt: WithdrawalReceiptEmail) => Promise<WithdrawalEmailResult>;
  complete: (
    id: string,
    token: string,
    result: WithdrawalEmailResult,
  ) => Promise<boolean>;
};

const productionDependencies: Dependencies = {
  claim: claimWithdrawalReceiptEmail,
  complete: completeWithdrawalReceiptEmail,
  send: sendWithdrawalReceiptEmail,
};

/**
 * Claims an owned persisted receipt, sends its exact text/HTML, and records the
 * outcome only while the claim is still current. A null result means another
 * worker owns delivery or the result was not durably recorded.
 *
 * @param identity Authenticated or scheduled owner identity.
 * @param id Persisted withdrawal identifier.
 * @param dependencies Optional delivery dependencies for isolated tests.
 * @returns Persisted transport outcome, or null if no current claim.
 */
export async function deliverWithdrawalReceipt(
  identity: Identity,
  id: string,
  dependencies: Dependencies = productionDependencies,
): Promise<WithdrawalEmailResult | null> {
  let claimed: ClaimedReceipt | null;
  try {
    claimed = await dependencies.claim(identity, id);
  } catch {
    return null;
  }

  if (!claimed?.emailClaimToken) {
    return null;
  }

  let result: WithdrawalEmailResult;
  try {
    result = await dependencies.send({
      id: claimed.id,
      email: claimed.email,
      receiptText: claimed.receiptText,
      ...(claimed.receiptHtml ? { receiptHtml: claimed.receiptHtml } : {}),
    });
  } catch {
    result = { status: 'failed' };
  }

  try {
    const completed = await dependencies.complete(
      claimed.id,
      claimed.emailClaimToken,
      result,
    );
    return completed ? result : null;
  } catch {
    return null;
  }
}
