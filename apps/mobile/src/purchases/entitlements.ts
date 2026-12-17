import type { CustomerInfo } from 'react-native-purchases';

/** RevenueCat entitlement checked by AllCrew Pro. Keep aligned with apps/api/src/domain/entitlements.ts. */
export const PRO_ENTITLEMENT_ID = 'pro' as const;

export const PRO_OFFERING = {
  entitlementId: PRO_ENTITLEMENT_ID,
  monthlyPriceUsd: 6.99,
  annualPriceUsd: 59.99,
  trialDays: 7,
} as const;

export type ProPlan = 'monthly' | 'annual';

export type PurchaseResult = { status: 'not_configured' } | { status: 'native_unavailable' } | { status: 'active' } | { status: 'inactive' };

let configured = false;
let nativeMissing = false;

export function isPurchasesConfigured(): boolean {
  return configured;
}

export function purchasesNativeMissing(): boolean {
  return nativeMissing;
}

async function loadPurchases(): Promise<typeof import('react-native-purchases').default | null> {
  try {
    const mod = await import('react-native-purchases');
    return mod.default;
  } catch {
    return null;
  }
}

/**
 * Loads RevenueCat only when a public SDK key is set.
 * Expo Go has no react-native-purchases native module, so a missing key never touches it.
 */
export async function configurePurchases(apiKey: string | undefined): Promise<void> {
  configured = false;
  nativeMissing = false;
  if (!apiKey) return;
  const Purchases = await loadPurchases();
  if (!Purchases) {
    nativeMissing = true;
    return;
  }
  try {
    Purchases.configure({ apiKey });
    configured = true;
  } catch {
    configured = false;
    nativeMissing = true;
  }
}

export async function identifyPurchases(appUserId: string): Promise<void> {
  if (!configured) return;
  const Purchases = await loadPurchases();
  if (!Purchases) return;
  try {
    await Purchases.logIn(appUserId);
  } catch {
    // Identity is optional when the store account is not signed in.
  }
}

export async function hasProEntitlement(): Promise<boolean> {
  if (!configured) return false;
  const Purchases = await loadPurchases();
  if (!Purchases) return false;
  const info: CustomerInfo = await Purchases.getCustomerInfo();
  return info.entitlements.active[PRO_ENTITLEMENT_ID] !== undefined;
}

/**
 * Hook for a configured RevenueCat app. Package purchase against a live offering
 * stays behind the store SDK; the AllCrew trial itself is POST /v1/entitlements/trial.
 */
export async function purchaseProPlan(plan: ProPlan): Promise<PurchaseResult> {
  if (!process.env.EXPO_PUBLIC_REVENUECAT_API_KEY) return { status: 'not_configured' };
  if (!configured) return { status: 'native_unavailable' };
  void plan;
  try {
    const active = await hasProEntitlement();
    return { status: active ? 'active' : 'inactive' };
  } catch {
    return { status: 'inactive' };
  }
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
