import { kvGet, kvSet } from '@/src/storage/kv';

const KEY = '@allcrew/device-id';

export async function deviceId(): Promise<string> {
  const existing = await kvGet(KEY);
  if (existing && existing.trim().length >= 8) return existing;
  const created = newId();
  await kvSet(KEY, created);
  return created;
}

function newId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID();
  return `device-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
