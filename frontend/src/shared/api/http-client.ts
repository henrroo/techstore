import { env } from '../../config/env';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type JsonBody = Record<string, unknown> | unknown[];

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${env.apiUrl}${path}`, {
      ...init,
      // Content-Type only with a body: a plain GET then needs no CORS preflight.
      headers: init.body ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
    });
  } catch {
    throw new ApiError(0, 'Network error, please check your connection');
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      (payload as { message?: string | string[] } | null)?.message ?? response.statusText;
    throw new ApiError(response.status, Array.isArray(message) ? message.join(', ') : message);
  }
  return payload as T;
}

export const httpClient = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: JsonBody) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
};
