const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

type ApiOptions = {
  method?: string;
  body?: unknown;
};

/** Thin fetch wrapper — includes cookies and sets Content-Type. */
export async function apiFetch<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? 'GET',
    credentials: 'include',           // send / receive httpOnly cookies
    headers: { 'Content-Type': 'application/json' },
    body: opts.body != null ? JSON.stringify(opts.body) : undefined,
  });

  if (!res.ok) {
    let message = `Request failed: ${res.status}`;
    try {
      const json = await res.json();
      message = json?.message ?? message;
    } catch {}
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export type SafeUser = {
  id: string;
  email: string;
  name: string;
  role: 'BRAND' | 'INFLUENCER';
};

export type AuthResponse = { user: SafeUser };
