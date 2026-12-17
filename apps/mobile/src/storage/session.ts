import type { PublicUser } from '@/src/api/types';
import { kvGet, kvRemove, kvSet } from '@/src/storage/kv';

const KEY = '@allcrew/session';

export interface Session {
  token: string;
  user: PublicUser;
}

export async function loadSession(): Promise<Session | null> {
  const raw = await kvGet(KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isSession(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveSession(session: Session): Promise<void> {
  await kvSet(KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  await kvRemove(KEY);
}

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false;
  const session = value as Session;
  return (
    typeof session.token === 'string' &&
    session.token.length > 0 &&
    !!session.user &&
    typeof session.user.id === 'string' &&
    typeof session.user.name === 'string' &&
    typeof session.user.email === 'string' &&
    (session.user.role === 'coach' || session.user.role === 'parent')
  );
}
