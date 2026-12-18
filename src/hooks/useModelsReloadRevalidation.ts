import { useEffect, useRef } from 'react';
import { useModelsStore } from '@/stores';

// Allow a short buffer past reloadPendingUntil so the follow-up fetch starts after async reload settles.
export const RELOAD_REVALIDATION_BUFFER_MS = 100;

export interface ReloadRevalidationClock<TimerId = ReturnType<typeof setTimeout>> {
  now?: () => number;
  setTimer: (fn: () => void, delayMs: number) => TimerId;
  clearTimer: (id: TimerId) => void;
}

export function scheduleModelsReloadRevalidation<TimerId = ReturnType<typeof setTimeout>>(
  reloadPendingUntil: number,
  revalidate: () => void,
  clock?: ReloadRevalidationClock<TimerId>
): () => void {
  const remainingMs = reloadPendingUntil - (clock?.now ?? Date.now)();
  if (remainingMs <= 0) {
    return () => {};
  }
  const delayMs = remainingMs + RELOAD_REVALIDATION_BUFFER_MS;
  if (!clock) {
    const timerId = setTimeout(revalidate, delayMs);
    return () => clearTimeout(timerId);
  }
  const timerId = clock.setTimer(revalidate, delayMs);
  return () => clock.clearTimer(timerId);
}

export function useModelsReloadRevalidation(
  enabled: boolean,
  revalidate: () => void | Promise<unknown>
) {
  const reloadPendingUntil = useModelsStore((state) => state.reloadPendingUntil);
  const revalidateRef = useRef(revalidate);
  useEffect(() => {
    revalidateRef.current = revalidate;
  });

  useEffect(() => {
    if (!enabled || reloadPendingUntil <= 0) return;
    return scheduleModelsReloadRevalidation(reloadPendingUntil, () => {
      void revalidateRef.current();
    });
  }, [enabled, reloadPendingUntil]);
}