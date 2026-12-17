import { DomainError } from './errors.ts';

const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;

export async function pkceChallenge(verifier: string): Promise<string> {
  assertVerifier(verifier);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

export function assertVerifier(verifier: string): void {
  if (!VERIFIER.test(verifier)) {
    throw new DomainError('PKCE_MISMATCH', 'The PKCE verifier does not match');
  }
}

function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}
