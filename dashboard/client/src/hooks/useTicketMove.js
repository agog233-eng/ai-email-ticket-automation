import { useCallback, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useToast } from '../components/ui';

/**
 * Optimistic Trello status changes: the UI shows the new list immediately,
 * rolls back on error, and calls onDone() after Trello confirms.
 */
export function useTicketMove(onDone) {
  const toast = useToast();
  const [overrides, setOverrides] = useState({}); // cardId -> list
  const [pending, setPending] = useState({}); // cardId -> true

  const move = useCallback(
    async (cardId, list, fromList) => {
      if (!cardId || list === fromList) return;
      setOverrides((o) => ({ ...o, [cardId]: list }));
      setPending((p) => ({ ...p, [cardId]: true }));
      try {
        await apiFetch(`/tickets/${cardId}/status`, { method: 'PATCH', body: { list } });
        toast.success(`Ticket moved to "${list}" in Trello.`);
        await onDone?.();
        setOverrides((o) => {
          const next = { ...o };
          delete next[cardId];
          return next;
        });
      } catch (err) {
        setOverrides((o) => {
          const next = { ...o };
          delete next[cardId]; // rollback to the server value
          return next;
        });
        toast.error(`Could not move the ticket: ${err.message}`);
      } finally {
        setPending((p) => {
          const next = { ...p };
          delete next[cardId];
          return next;
        });
      }
    },
    [toast, onDone],
  );

  const listOf = useCallback((t) => overrides[t.cardId] ?? t.list, [overrides]);
  return { move, listOf, pending };
}
