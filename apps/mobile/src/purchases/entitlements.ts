import Purchases, { type CustomerInfo } from 'react-native-purchases';

/** RevenueCat entitlement checked by AllCrew Pro. Keep aligned with apps/api/src/domain/entitlements.ts. */
export const PRO_ENTITLEMENT_ID = 'pro' as const;

export const PRO_OFFERING = {
  entitlementId: PRO_ENTITLEMENT_ID,
  monthlyPriceUsd: 6.99,
  annualPriceUsd: 59.99,
  trialDays: 7,
} as const;

export type ProPlan = 'monthly' | 'annual';

export type PurchaseResult = { status: 'not_configured' } | { status: 'active' } | { status: 'inactive' };

let configured = false;

export function isPurchasesConfigured(): boolean {
  return configured;
}

export async function configurePurchases(apiKey: string | undefined): Promise<void> {
  if (!apiKey) {
    configured = false;
    return;
  }
  Purchases.configure({ apiKey });
  configured = true;
}

export async function hasProEntitlement(): Promise<boolean> {
  if (!configured) return false;
  const info: CustomerInfo = await Purchases.getCustomerInfo();
  return info.entitlements.active[PRO_ENTITLEMENT_ID] !== undefined;
}

/**
 * Stub purchase entry. A configured app reads the "pro" entitlement.
 * Package selection against a live RevenueCat offering comes later.
 */
export async function purchaseProPlan(plan: ProPlan): Promise<PurchaseResult> {
  if (!configured) return { status: 'not_configured' };
  void plan;
  const active = await hasProEntitlement();
  return { status: active ? 'active' : 'inactive' };
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
