import type { EntitlementRecord, Offering } from './types.ts';

/** RevenueCat entitlement identifier for AllCrew Pro. */
export const PRO_ENTITLEMENT_ID = 'pro' as const;
export const PRO_MONTHLY_PRICE_USD = 6.99;
export const PRO_ANNUAL_PRICE_USD = 59.99;
export const PRO_TRIAL_DAYS = 7;

export function offering(): Offering {
  return {
    entitlementId: PRO_ENTITLEMENT_ID,
    monthlyPriceUsd: PRO_MONTHLY_PRICE_USD,
    annualPriceUsd: PRO_ANNUAL_PRICE_USD,
    trialDays: PRO_TRIAL_DAYS,
  };
}

/**
 * A parent holds Pro while the entitlement is active and `now` is strictly
 * before `endsAt`. A 7-day trial started at 2026-05-01T12:00:00 is active
 * through 2026-05-07 and over at 2026-05-08T12:00:00.
 * Coaches never consult this record; their access is free.
 */
export function isEntitlementActive(record: EntitlementRecord | null, now: string): boolean {
  if (!record || record.entitlementId !== PRO_ENTITLEMENT_ID) return false;
  if (record.status !== 'active') return false;
  return now < record.endsAt;
}
