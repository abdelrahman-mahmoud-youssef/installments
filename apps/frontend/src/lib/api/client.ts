import { routes } from '@/lib/routes';

const SUBSCRIPTION_INACTIVE_ERROR_CODE = 'SUBSCRIPTION_INACTIVE';
const ACCESS_DENIED_ERROR_CODE = 'ACCESS_DENIED';

export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';

export const IDEMPOTENT_REPLAYED_HEADER = 'Idempotent-Replayed';

export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
  code?: string;
  violations?: string[];
}

export class ApiError extends Error {
  readonly statusCode: number;
  readonly details: string[];
  readonly code: string | null;
  readonly violations: string[];

  constructor(body: ApiErrorBody) {
    const details = Array.isArray(body.message) ? body.message : [body.message];
    super(details.join(' '));
    this.name = 'ApiError';
    this.statusCode = body.statusCode;
    this.details = details;
    this.code = body.code ?? null;
    this.violations = body.violations ?? [];
  }
}

export function hasApiErrorCode(error: unknown, code: string): boolean {
  return error instanceof ApiError && error.code === code;
}

export function isSubscriptionInactiveError(error: unknown): boolean {
  return hasApiErrorCode(error, SUBSCRIPTION_INACTIVE_ERROR_CODE);
}

export function isAccessDeniedError(error: unknown): boolean {
  return hasApiErrorCode(error, ACCESS_DENIED_ERROR_CODE);
}

export async function postJson<T>(url: string, payload: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const body = (await response.json()) as T | ApiErrorBody;
  if (!response.ok) {
    throw new ApiError(body as ApiErrorBody);
  }
  return body as T;
}

interface ApiClientOptions {
  basePath: string;
  loginPath: string;
}

export function createApiClient({ basePath, loginPath }: ApiClientOptions) {
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${basePath}/${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });

    if (response.status === 204) {
      return undefined as T;
    }

    const body: unknown = await response.json();

    if (!response.ok) {
      if (response.status === 401 && typeof window !== 'undefined') {
        window.location.href = loginPath;
      }
      throw new ApiError(body as ApiErrorBody);
    }

    return body as T;
  }

  return {
    get: <T>(path: string): Promise<T> => request<T>(path),
    post: <T>(path: string, data?: unknown, headers?: Record<string, string>): Promise<T> =>
      request<T>(path, { method: 'POST', body: data ? JSON.stringify(data) : undefined, headers }),
    patch: <T>(path: string, data?: unknown): Promise<T> =>
      request<T>(path, { method: 'PATCH', body: data ? JSON.stringify(data) : undefined }),
    put: <T>(path: string, data?: unknown): Promise<T> =>
      request<T>(path, { method: 'PUT', body: data ? JSON.stringify(data) : undefined }),
    delete: <T>(path: string): Promise<T> => request<T>(path, { method: 'DELETE' }),
  };
}

export const apiClient = createApiClient({ basePath: '/api/backend', loginPath: routes.login });
