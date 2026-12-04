import { useMemo } from 'react';
import { useApi } from './useApi';
import { CountsContext } from './counts-context';

// Real counts for the sidebar badge (new tickets) and the bell (human review queue).
export function CountsProvider({ children }) {
  const { data, refresh } = useApi('/inbox/counts', { pollMs: 60_000 });
  const value = useMemo(() => ({ counts: data, refresh }), [data, refresh]);
  return <CountsContext.Provider value={value}>{children}</CountsContext.Provider>;
}
