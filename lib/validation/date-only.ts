/**
 * @fileoverview Timezone-independent validation and parsing for date-only
 * `YYYY-MM-DD` values used by portfolio forms and fiscal history imports.
 */

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Returns true when a value is a real Gregorian calendar date in `YYYY-MM-DD`
 * form. This intentionally validates the date parts before constructing a
 * `Date`, so JavaScript rollover cannot turn invalid dates into valid ones.
 *
 * @param value Candidate date-only string.
 * @returns Whether the input is a valid date-only value.
 */
export function isValidDateOnlyString(value: string) {
  return parseDateOnlyParts(value) !== null;
}

/**
 * Parses a valid date-only string into a UTC-midnight `Date`.
 *
 * @param value Candidate date-only string.
 * @returns UTC-midnight date, or `null` when the input is not a real date.
 */
export function parseDateOnlyToUtcDate(value?: string | null) {
  const parts = parseDateOnlyParts(value?.trim() ?? '');

  if (!parts) {
    return null;
  }

  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

/**
 * Checks whether a date-only string is on or after one persisted calendar day.
 *
 * @param value Candidate date-only string.
 * @param minimumDate Earliest allowed persisted date.
 * @returns Whether the candidate date is valid and not before the minimum.
 */
export function isDateOnlyOnOrAfterDate(value: string, minimumDate: Date) {
  const parsedDate = parseDateOnlyToUtcDate(value);

  if (!parsedDate) {
    return false;
  }

  return parsedDate.getTime() >= getUtcDateOnlyTime(minimumDate);
}

/**
 * Returns the UTC-midnight timestamp for a persisted date's calendar day.
 *
 * @param value Persisted date to normalize.
 * @returns UTC timestamp for the same UTC calendar day at midnight.
 */
export function getUtcDateOnlyTime(value: Date) {
  return Date.UTC(
    value.getUTCFullYear(),
    value.getUTCMonth(),
    value.getUTCDate(),
  );
}

function parseDateOnlyParts(value: string) {
  const match = DATE_ONLY_PATTERN.exec(value);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12) {
    return null;
  }

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  if (day < 1 || day > daysInMonth) {
    return null;
  }

  return { day, month, year };
}
