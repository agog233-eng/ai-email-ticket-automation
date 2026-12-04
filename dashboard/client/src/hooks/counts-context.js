import { createContext, useContext } from 'react';

export const CountsContext = createContext(null);

/** { counts: { total, newTickets, reviewQueue } | null, refresh } */
export function useCounts() {
  const ctx = useContext(CountsContext);
  if (!ctx) throw new Error('useCounts must be used inside <CountsProvider>');
  return ctx;
}
