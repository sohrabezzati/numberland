/** Admin API client: same-origin, cookie session, CSRF header on every request. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

type Listener = (err: ApiError) => void;
let onAuthLost: Listener | null = null;
export function setAuthLostHandler(fn: Listener) {
  onAuthLost = fn;
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${url}`, {
    method,
    credentials: 'same-origin',
    headers: {
      'X-Gelim-Admin': '1',
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    const err = new ApiError(String(data?.error || `HTTP ${res.status}`), res.status, data?.code);
    if (res.status === 401 && !url.startsWith('/auth/')) onAuthLost?.(err);
    throw err;
  }
  return data as T;
}

export const api = {
  get: <T,>(url: string) => request<T>('GET', url),
  post: <T,>(url: string, body: unknown = {}) => request<T>('POST', url, body),
  patch: <T,>(url: string, body: unknown = {}) => request<T>('PATCH', url, body),
  put: <T,>(url: string, body: unknown = {}) => request<T>('PUT', url, body),
  del: <T,>(url: string) => request<T>('DELETE', url),
};

export const qs = (o: Record<string, unknown>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};
