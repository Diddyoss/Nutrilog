import type { ReactNode } from 'react';
import { Portal } from './Portal';
import { usePresenceClosing } from './Presence';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { useScrollLock } from '../hooks/useScrollLock';
import { scrollFocusedFieldIntoView } from '../lib/motion';

interface ModalProps {
  /** Called when the backdrop is tapped or Escape is pressed. */
  onClose: () => void;
  children: ReactNode;
}

/**
 * Bottom-sheet dialog over a dimmed backdrop; tapping the backdrop or
 * pressing Escape closes it. Wrap the conditional render in <Presence> to
 * animate the exit. Locks body scroll while open and keeps the focused
 * field visible above the on-screen keyboard.
 */
export function Modal({ onClose, children }: ModalProps) {
  const closing = usePresenceClosing();
  useScrollLock();
  useEscapeKey(onClose, !closing);
  return (
    <Portal>
      <div className={`modal-overlay${closing ? ' closing' : ''}`} onClick={onClose}>
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
          onFocus={scrollFocusedFieldIntoView}
        >
          {children}
        </div>
      </div>
    </Portal>
  );
}
