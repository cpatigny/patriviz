/**
 * @fileoverview Exact decimal helpers for portfolio money and fixed-scale
 * quantity arithmetic.
 */

const MAX_SAFE_INTEGER_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_INTEGER_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);

/**
 * Bounds user-entered non-negative decimals before BigInt conversion.
 * Monetary values must remain exact as JS cents. Quantities and unit
 * prices must fit the portfolio's Decimal(20, 8) fields.
 * @param value Plain decimal string using a dot separator.
 * @param scale Number of fractional digits in the destination field.
 * @returns Whether the amount fits both persistence and calculations.
 */
export function fitsPortfolioDecimal(value: string, scale = 2) {
  if (value.length > 32 || !/^\d+(?:\.\d+)?$/.test(value)) return false;
  const [whole = '', fraction = ''] = value.split('.');
  if (fraction.length > scale || whole.replace(/^0+/, '').length > 20 - scale)
    return false;
  return (
    scale !== 2 || moneyAmountToMinorUnits(value) <= MAX_SAFE_INTEGER_BIGINT
  );
}

/**
 * Converts a decimal string to a fixed-scale integer without floating-point
 * arithmetic.
 *
 * @param value Decimal string to convert.
 * @param scale Number of decimal digits to preserve.
 * @returns Integer representation at the requested scale.
 */
export function decimalStringToScaledBigInt(value: string, scale: number) {
  const normalizedValue = value.trim();
  const isNegative = normalizedValue.startsWith('-');
  const unsignedValue = isNegative ? normalizedValue.slice(1) : normalizedValue;
  const [integerPart = '0', decimalPart = ''] = unsignedValue.split('.');
  const normalizedIntegerPart = integerPart || '0';
  const normalizedDecimalPart = decimalPart.padEnd(scale, '0').slice(0, scale);
  const scaledValue =
    BigInt(normalizedIntegerPart) * BigInt(10) ** BigInt(scale) +
    BigInt(normalizedDecimalPart || '0');

  return isNegative ? -scaledValue : scaledValue;
}

/**
 * Formats a fixed-scale integer as a normalized decimal string.
 *
 * @param value Fixed-scale integer value.
 * @param scale Number of decimal digits to render.
 * @returns Normalized decimal string.
 */
export function scaledBigIntToDecimalString(value: bigint, scale: number) {
  const zero = BigInt(0);
  const sign = value < zero ? '-' : '';
  const absoluteValue = value < zero ? -value : value;
  const paddedValue = absoluteValue.toString().padStart(scale + 1, '0');
  const integerPart = paddedValue.slice(0, -scale);
  const decimalPart = paddedValue.slice(-scale);

  return `${sign}${integerPart}.${decimalPart}`;
}

/**
 * Converts a database money string to exact cents.
 *
 * @param amount Decimal money string.
 * @returns Amount expressed in cents.
 */
export function moneyAmountToMinorUnits(amount: string) {
  return decimalStringToScaledBigInt(amount, 2);
}

/**
 * Converts exact cents to the normalized money string used by persistence and
 * formatters.
 *
 * @param cents Amount expressed in cents.
 * @returns Decimal money string with two fraction digits.
 */
export function minorUnitsToMoneyAmount(cents: bigint | number) {
  return scaledBigIntToDecimalString(BigInt(cents), 2);
}

/**
 * Adds database money strings exactly.
 *
 * @param left First money amount.
 * @param right Second money amount.
 * @returns Sum as a normalized money string.
 */
export function addMoneyAmounts(left: string, right: string) {
  return minorUnitsToMoneyAmount(
    moneyAmountToMinorUnits(left) + moneyAmountToMinorUnits(right),
  );
}

/**
 * Subtracts one database money string from another exactly.
 *
 * @param left Base money amount.
 * @param right Money amount to subtract.
 * @returns Difference as a normalized money string.
 */
export function subtractMoneyAmounts(left: string, right: string) {
  return minorUnitsToMoneyAmount(
    moneyAmountToMinorUnits(left) - moneyAmountToMinorUnits(right),
  );
}

/**
 * Sums database money strings exactly.
 *
 * @param values Money amounts to sum.
 * @returns Sum as a normalized money string.
 */
export function sumMoneyAmounts(values: readonly string[]) {
  return minorUnitsToMoneyAmount(
    values.reduce(
      (total, value) => total + moneyAmountToMinorUnits(value),
      BigInt(0),
    ),
  );
}

/**
 * Rounds a fixed-scale integer to another fixed scale using half-up rounding.
 *
 * @param value Integer value at `fromScale`.
 * @param fromScale Current scale.
 * @param toScale Target scale.
 * @returns Rounded integer value at `toScale`.
 */
export function roundScaledBigInt(
  value: bigint,
  fromScale: number,
  toScale: number,
) {
  if (fromScale <= toScale) {
    return value * BigInt(10) ** BigInt(toScale - fromScale);
  }

  const divisor = BigInt(10) ** BigInt(fromScale - toScale);
  const quotient = value / divisor;
  const remainder = value % divisor;

  return remainder * BigInt(2) >= divisor ? quotient + BigInt(1) : quotient;
}

/**
 * Converts exact cents to `number` only after verifying the value is inside
 * JavaScript's safe integer range.
 *
 * @param cents Exact cent amount.
 * @returns Safe integer cent amount.
 * @throws When the value is too large for `number` without precision loss.
 */
export function centsToSafeNumber(cents: bigint) {
  if (cents > MAX_SAFE_INTEGER_BIGINT || cents < MIN_SAFE_INTEGER_BIGINT) {
    throw new Error('Money amount exceeds the safe calculation range.');
  }

  return Number(cents);
}

/**
 * Converts a database money string to safe integer cents.
 *
 * @param amount Decimal money string.
 * @returns Safe integer cents.
 */
export function moneyAmountToSafeNumberCents(amount: string) {
  return centsToSafeNumber(moneyAmountToMinorUnits(amount));
}

/**
 * Multiplies a quantity by a unit price and rounds the product to cents without
 * floating-point arithmetic.
 *
 * @param quantity Decimal quantity string.
 * @param unitPrice Decimal unit price string.
 * @returns Safe integer cents.
 */
export function decimalProductToSafeNumberCents(
  quantity: string,
  unitPrice: string,
) {
  const quantityScale = getDecimalScale(quantity);
  const unitPriceScale = getDecimalScale(unitPrice);
  const product =
    decimalStringToScaledBigInt(quantity, quantityScale) *
    decimalStringToScaledBigInt(unitPrice, unitPriceScale);
  const productCents = roundScaledBigInt(
    product,
    quantityScale + unitPriceScale,
    2,
  );

  return centsToSafeNumber(productCents);
}

function getDecimalScale(value: string) {
  return value.trim().split('.')[1]?.length ?? 0;
}
