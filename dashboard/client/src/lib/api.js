// Thin fetch wrapper. The frontend only ever talks to our own backend under /api.

export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function apiFetch(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('NETWORK', 'Cannot reach the local backend. Is it running on port 3001?', 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON response (e.g. proxy error page)
  }

  if (!res.ok) {
    const e = data?.error;
    throw new ApiError(
      e?.code || `HTTP_${res.status}`,
      e?.message || `Request failed (HTTP ${res.status})`,
      res.status,
    );
  }
  return data;
}
