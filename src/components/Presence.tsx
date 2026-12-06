import { createContext, useContext, useRef } from 'react';
import type { ReactNode } from 'react';
import { usePresence } from '../hooks/usePresence';

const ClosingContext = createContext(false);

/** True while the nearest <Presence> is playing its exit animation. */
export function usePresenceClosing(): boolean {
  return useContext(ClosingContext);
}

/**
 * Keeps an overlay mounted through its exit animation when `show` turns
 * false, so EVERY close path animates — backdrop, Cancel, Escape, and a
 * parent clearing its state after a save — without the overlay having to
 * own its close. While closing it re-renders the last children it saw
 * (their props are frozen at that moment) and publishes `closing` for
 * <Modal> to style.
 */
export function Presence({ show, children }: { show: boolean; children: ReactNode }) {
  const { mounted, closing } = usePresence(show);
  const last = useRef<ReactNode>(null);
  if (show) last.current = children;
  if (!mounted) return null;
  return <ClosingContext.Provider value={closing}>{show ? children : last.current}</ClosingContext.Provider>;
}
