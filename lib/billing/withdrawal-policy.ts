/** @fileoverview Paris calendar withdrawal deadlines and conservative cash refund arithmetic. */

/** Calculates the inclusive statutory deadline using metropolitan French public holidays.
 * @param concludedAt Immutable Stripe subscription creation date.
 * @returns Last eligible millisecond, extended to the next working day.
 * @throws Error for invalid dates.
 */
export function getWithdrawalDeadline(concludedAt: Date): Date {
  if (!Number.isFinite(concludedAt.getTime()))
    throw new Error('Invalid conclusion');
  const paris = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(concludedAt);
  const day = new Date(`${paris}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 14);
  while (
    day.getUTCDay() === 0 ||
    day.getUTCDay() === 6 ||
    frenchHolidays(day.getUTCFullYear()).has(day.toISOString().slice(0, 10))
  )
    day.setUTCDate(day.getUTCDate() + 1);
  const midnight = new Date(day.getTime() + 86400000);
  // Offset at local noon is also the offset at the following midnight on the final working day.
  const offsetLabel = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Paris',
    timeZoneName: 'shortOffset',
  })
    .formatToParts(new Date(day.getTime() + 43200000))
    .find((part) => part.type === 'timeZoneName')?.value;
  const offset =
    offsetLabel === 'GMT+2' ? 2 : offsetLabel === 'GMT+1' ? 1 : NaN;
  if (!Number.isFinite(offset)) throw new Error('Unsupported timezone');
  return new Date(midnight.getTime() - offset * 3600000 - 1);
}

/** Checks the original contract window, never renewal or trial dates.
 * @param concludedAt Contract anchor.
 * @param now Server time.
 * @returns Whether a new declaration may be accepted.
 */
export function isWithdrawalEligible(concludedAt: Date, now: Date): boolean {
  return (
    Number.isFinite(concludedAt.getTime()) &&
    Number.isFinite(now.getTime()) &&
    now >= concludedAt &&
    now <= getWithdrawalDeadline(concludedAt)
  );
}

function frenchHolidays(year: number): Set<string> {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const date = ((h + l - 7 * m + 114) % 31) + 1;
  const easter = Date.UTC(year, month - 1, date);
  return new Set([
    ...[
      '01-01',
      '05-01',
      '05-08',
      '07-14',
      '08-15',
      '11-01',
      '11-11',
      '12-25',
    ].map((day) => `${year}-${day}`),
    ...[1, 39, 50].map((days) =>
      new Date(easter + days * 86400000).toISOString().slice(0, 10),
    ),
  ]);
}

/** Computes entitlement against actual paid cash, deducting refunds already issued.
 * @param input Verified cash and paid service period, Unix seconds.
 * @returns Integer cents that may still be refunded.
 * @throws Error when payment or period evidence is malformed.
 */
export function computeWithdrawalRefund(input: {
  amountPaidCents: number;
  alreadyRefundedCents: number;
  periodStart: number;
  periodEnd: number;
  submittedAt: number;
  trialEnd: number | null;
  hasConsent: boolean;
}): number {
  const {
    amountPaidCents: paid,
    alreadyRefundedCents: refunded,
    periodEnd: end,
  } = input;
  const start = Math.max(
    input.periodStart,
    input.trialEnd ?? input.periodStart,
  );
  if (
    ![paid, refunded].every(Number.isSafeInteger) ||
    paid < 0 ||
    refunded < 0 ||
    refunded > paid ||
    ![start, end, input.submittedAt].every(Number.isFinite) ||
    end <= start
  )
    throw new Error('Ambiguous payment evidence');
  const used = input.hasConsent
    ? Math.min(1, Math.max(0, (input.submittedAt - start) / (end - start)))
    : 0;
  return Math.max(0, paid - Math.floor(paid * used) - refunded);
}
