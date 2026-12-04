import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from '../lib/api';
import { HealthContext } from './health-context';

const POLL_MS = 60_000;

// Loads /api/health once for the whole app (sidebar, banner, Settings, Overview) and re-checks every minute.
export function HealthProvider({ children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const controller = useRef(null);

  const load = useCallback(async (force = false) => {
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    setLoading(true);
    try {
      const res = await apiFetch(`/health${force ? '?refresh=1' : ''}`, { signal: ac.signal });
      setData(res);
      setError(null);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err);
    } finally {
      if (controller.current === ac) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(() => load(), POLL_MS);
    return () => {
      clearInterval(id);
      controller.current?.abort();
    };
  }, [load]);

  // Backend not reachable (e.g. still starting next to Vite): retry every 3 s instead of 60 s.
  const offline = error?.code === 'NETWORK' || error?.status === 502 || error?.status === 504;
  useEffect(() => {
    if (!offline) return;
    const id = setTimeout(() => load(), 3000);
    return () => clearTimeout(id);
  }, [offline, error, load]);

  const value = useMemo(() => {
    const backend =
      error?.code === 'NETWORK' || error?.status === 502 || error?.status === 504
        ? 'offline'
        : data
          ? 'online'
          : error
            ? 'online'
            : 'checking';
    return {
      data,
      error,
      loading,
      backend,
      refresh: () => load(true),
      integration: (id) => data?.integrations?.find((i) => i.id === id) ?? null,
    };
  }, [data, error, loading, load]);

  return <HealthContext.Provider value={value}>{children}</HealthContext.Provider>;
}
