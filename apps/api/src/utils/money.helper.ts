import { Prisma } from '../generated/prisma/client.js';

/**
 * Safely convert any numeric input to a Prisma Decimal.
 * Always use this for AFN money values — never raw JS numbers.
 */
export function toDecimal(value: number | string): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

/**
 * Calculate platform cut and club amount from a total.
 * Returns zeroes when cutPercent is 0.
 *
 * @deprecated Use calculateFee() instead for new code
 */
export function splitAmount(
  totalAfn: Prisma.Decimal,
  cutPercent: Prisma.Decimal,
): { platformCutAfn: Prisma.Decimal; clubAmountAfn: Prisma.Decimal } {
  const platformCutAfn = totalAfn.mul(cutPercent).div(100).toDecimalPlaces(2);
  const clubAmountAfn = totalAfn.sub(platformCutAfn);
  return { platformCutAfn, clubAmountAfn };
}

/**
 * Calculate a fee from a base amount given a fee type and value.
 * Use for both club cut and user fee calculations.
 *
 * @param baseAfn - The base amount to calculate the fee from
 * @param feeType - Either 'FLAT' (fixed amount) or 'PERCENTAGE' (% of base)
 * @param feeValue - The fee value (AFN for FLAT, percentage for PERCENTAGE)
 * @returns The calculated fee amount in AFN
 *
 * @example
 * // Flat: slot = 1000 AFN, fee = 50 AFN → returns 50
 * calculateFee(toDecimal(1000), 'FLAT', toDecimal(50))
 *
 * @example
 * // Percentage: slot = 1000 AFN, fee = 5% → returns 50
 * calculateFee(toDecimal(1000), 'PERCENTAGE', toDecimal(5))
 */
export function calculateFee(
  baseAfn: Prisma.Decimal,
  feeType: 'FLAT' | 'PERCENTAGE',
  feeValue: Prisma.Decimal,
): Prisma.Decimal {
  if (feeType === 'FLAT') {
    return feeValue;
  }
  // PERCENTAGE: (baseAfn * feeValue) / 100
  return baseAfn.mul(feeValue).div(100).toDecimalPlaces(2);
}

/**
 * Calculate the deposit amount from a full slot price and deposit percentage.
 *
 * @param priceAfn - The full slot price in AFN
 * @param depositPercent - The deposit percentage (0-100)
 * @returns The deposit amount in AFN
 *
 * @example
 * // 10% deposit on 1000 AFN slot
 * calculateDeposit(toDecimal(1000), toDecimal(10)) // → 100
 *
 * @example
 * // 0% deposit (full payment required)
 * calculateDeposit(toDecimal(1000), toDecimal(0)) // → 0
 */
export function calculateDeposit(
  priceAfn: Prisma.Decimal,
  depositPercent: Prisma.Decimal,
): Prisma.Decimal {
  return priceAfn.mul(depositPercent).div(100).toDecimalPlaces(2);
}
