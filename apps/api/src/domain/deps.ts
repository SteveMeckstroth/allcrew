import { nowNaive } from './time.ts';

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface Deps {
  now: () => string;
  newId: () => string;
  newInviteCode: () => string;
  newToken: () => string;
}

export function createSequence(prefix: string): () => string {
  let n = 0;
  return () => {
    n += 1;
    return `${prefix}-${n}`;
  };
}

export function createSequentialInviteCodes(): () => string {
  let n = 0;
  return () => {
    n += 1;
    let value = n;
    const chars = ['A', 'A', 'A', 'A', 'A', 'A'];
    for (let i = chars.length - 1; i >= 0; i -= 1) {
      chars[i] = INVITE_ALPHABET[value % INVITE_ALPHABET.length] ?? 'A';
      value = Math.floor(value / INVITE_ALPHABET.length);
    }
    return chars.join('');
  };
}

export function randomInviteCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (const byte of bytes) {
    code += INVITE_ALPHABET[byte % INVITE_ALPHABET.length] ?? 'A';
  }
  return code;
}

export function createProductionDeps(): Deps {
  return {
    now: () => nowNaive(),
    newId: () => crypto.randomUUID(),
    newInviteCode: randomInviteCode,
    newToken: () => crypto.randomUUID(),
  };
}

export const INVITE_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
