import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/** Side panel on wide screens, full screen on phones. */
export function Dialog({ title, onClose, children }: {
  title: string;
  onClose(): void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    return () => {
      el.close();
      opener?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-head">
        <h2 id={id} tabIndex={-1} autoFocus>{title}</h2>
        <button type="button" className="quiet" onClick={onClose}>Close</button>
      </div>
      {children}
    </dialog>
  );
}

/** Asks once, in place, before deleting. */
export function DeleteButton({ label, warning, onDelete }: {
  label: string;
  warning: string;
  onDelete(): void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="quiet danger" onClick={() => setAsking(true)}>{label}</button>
    );
  }
  return (
    <div className="confirm" role="group" aria-label={label}>
      <p>{warning}</p>
      <button type="button" className="danger" onClick={onDelete}>{label}</button>
      <button type="button" autoFocus onClick={() => setAsking(false)}>Keep</button>
    </div>
  );
}
