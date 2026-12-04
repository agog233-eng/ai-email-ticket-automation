import { createContext, useContext } from 'react';

export const HealthContext = createContext(null);

/**
 * { data, error, loading, refresh, backend, integration(id) }
 * backend: 'checking' | 'online' | 'offline'
 */
export function useHealth() {
  const ctx = useContext(HealthContext);
  if (!ctx) throw new Error('useHealth must be used inside <HealthProvider>');
  return ctx;
}
