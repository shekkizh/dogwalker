'use client';

import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from 'react';
import { X } from 'lucide-react';

export const Feedback = createContext('');

export function TownSheet({
  title,
  context,
  icon,
  close,
  children,
}: {
  title: string;
  context?: string;
  icon?: ReactNode;
  close: () => void;
  children: ReactNode;
}) {
  const feedback = useContext(Feedback);
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    const trigger = document.activeElement;
    if (node && !node.open) node.showModal();
    return () => {
      node?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className="wb-sheet"
      ref={ref}
      aria-labelledby={titleId}
      closedby="any"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="wb-sheet-head">
        {icon && <span className="wb-sheet-icon">{icon}</span>}
        <div>
          {context && <div className="wb-small-label">{context}</div>}
          <h2 id={titleId}>{title}</h2>
        </div>
        <button className="wb-close" aria-label="Close panel" onClick={close}>
          <X size={19} />
        </button>
      </div>
      <div className="wb-sheet-body">
        <Suspense fallback={<output>Opening {title.toLowerCase()}…</output>}>
          {children}
        </Suspense>
        <output className="wb-panel-feedback" aria-live="polite">
          {feedback}
        </output>
      </div>
    </dialog>
  );
}
