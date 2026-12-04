import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api';

/**
 * GET helper with loading / error / refresh and optional polling.
 * Keeps the previous data while reloading, so the UI can show a "refreshing" state
 * instead of flashing skeletons. `path = null` disables the request.
 */
export function useApi(path, { pollMs = 0 } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: Boolean(path) });
  const [fetchedAt, setFetchedAt] = useState(null);
  const ctrl = useRef(null);

  const load = useCallback(async () => {
    if (!path) return;
    ctrl.current?.abort();
    const ac = new AbortController();
    ctrl.current = ac;
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await apiFetch(path, { signal: ac.signal });
      setState({ data, error: null, loading: false });
      setFetchedAt(Date.now());
    } catch (error) {
      if (error.name === 'AbortError') return;
      setState((s) => ({ data: s.data, error, loading: false }));
    }
  }, [path]);

  useEffect(() => {
    load();
    if (!pollMs) return () => ctrl.current?.abort();
    const id = setInterval(load, pollMs);
    return () => {
      clearInterval(id);
      ctrl.current?.abort();
    };
  }, [load, pollMs]);

  return { ...state, refresh: load, fetchedAt };
}
