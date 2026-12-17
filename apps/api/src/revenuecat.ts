import { DomainError } from './domain/errors.ts';
import { nowNaive } from './domain/time.ts';

export interface RevenueCatEventInput {
  appUserId: string;
  type: string;
  entitlementIds: string[];
  endsAt: string | null;
}

/**
 * RevenueCat sends the configured authorization header value. Accept either the
 * raw header or a Bearer token so the dashboard secret can be stored either way.
 * When the secret is unset, the webhook stays open and the miss is logged.
 */
export async function assertRevenueCatAuth(request: Request, configured: string | undefined): Promise<void> {
  const expected = configured?.trim() ?? '';
  if (!expected) {
    console.log(
      JSON.stringify({ service: 'allcrew-api', level: 'info', msg: 'revenuecat_webhook_auth_unconfigured' }),
    );
    return;
  }
  const header = request.headers.get('authorization') ?? '';
  const bearer = /^Bearer\s+(\S+)$/i.exec(header)?.[1] ?? '';
  const [headerMatch, bearerMatch] = await Promise.all([secretsMatch(header, expected), secretsMatch(bearer, expected)]);
  if (!headerMatch && !bearerMatch) {
    throw new DomainError('AUTH_REQUIRED', 'Invalid webhook authorization');
  }
}

export function parseRevenueCatEvent(body: Record<string, unknown>): RevenueCatEventInput {
  const event = body.event;
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    throw new DomainError('VALIDATION', 'RevenueCat event is required');
  }
  const record = event as Record<string, unknown>;
  const type = typeof record.type === 'string' ? record.type.trim() : '';
  if (!type) throw new DomainError('VALIDATION', 'type is required');
  const appUserId = typeof record.app_user_id === 'string' ? record.app_user_id.trim() : '';
  if (type !== 'TEST' && appUserId === '') throw new DomainError('VALIDATION', 'app_user_id is required');
  const entitlementIds: string[] = [];
  if (Array.isArray(record.entitlement_ids)) {
    for (const id of record.entitlement_ids) {
      if (typeof id === 'string' && id.trim() !== '') entitlementIds.push(id);
    }
  }
  if (typeof record.entitlement_id === 'string' && record.entitlement_id.trim() !== '') {
    entitlementIds.push(record.entitlement_id);
  }
  let endsAt: string | null = null;
  if (typeof record.expiration_at_ms === 'number' && Number.isFinite(record.expiration_at_ms)) {
    endsAt = nowNaive(new Date(record.expiration_at_ms));
  }
  return { appUserId, type, entitlementIds, endsAt };
}

async function secretsMatch(provided: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(provided)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  return fixedTimeEqual(providedHash, expectedHash);
}

function fixedTimeEqual(left: ArrayBuffer, right: ArrayBuffer): boolean {
  const subtle: { timingSafeEqual?: (a: ArrayBuffer, b: ArrayBuffer) => boolean } = crypto.subtle;
  if (typeof subtle.timingSafeEqual === 'function') {
    return subtle.timingSafeEqual(left, right);
  }
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  let mismatch = a.byteLength === b.byteLength ? 0 : 1;
  const length = Math.max(a.byteLength, b.byteLength);
  for (let i = 0; i < length; i += 1) mismatch |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return mismatch === 0;
}
