import { API_URL } from '@/src/api/config';
import { ApiError } from '@/src/api/errors';

interface RequestOptions {
  method?: 'GET' | 'POST';
  token?: string | null;
  body?: unknown;
  query?: Record<string, string>;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const url = new URL(`${API_URL}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) url.searchParams.set(key, value);

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'The AllCrew API could not be reached.');
  }

  const text = await response.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      throw new ApiError(response.status, 'INVALID_RESPONSE', 'The AllCrew API returned a response that was not JSON.');
    }
  }

  if (!response.ok) throw errorFrom(response.status, data);
  return data as T;
}

function errorFrom(status: number, data: unknown): ApiError {
  if (data && typeof data === 'object' && 'error' in data) {
    const error = (data as { error?: { code?: unknown; message?: unknown } }).error;
    const code = typeof error?.code === 'string' ? error.code : 'REQUEST_FAILED';
    const message = typeof error?.message === 'string' ? error.message : 'The request failed.';
    return new ApiError(status, code, message);
  }
  return new ApiError(status, 'REQUEST_FAILED', 'The request failed.');
}
