import { useState, type ReactNode } from 'react';

/** A list row that expands in place. The body only renders while open, so long lists stay fast. */
export function Fold({ title, sub, tags, action, lead, dim, children }: {
  title: ReactNode;
  sub?: ReactNode;
  tags?: ReactNode;
  /** Buttons beside the row that must not toggle it. */
  lead?: ReactNode;
  action?: ReactNode;
  dim?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`fx ${open ? 'on' : ''} ${dim ? 'dim' : ''}`}>
      <div className="fx-row">
        {lead}
        <button className="fx-head" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="grow"><span className="fx-t">{title}</span>{tags}{sub && <span className="sub fx-s">{sub}</span>}</span>
          <span className="fx-c" aria-hidden="true">›</span>
        </button>
        {action}
      </div>
      {open && <div className="fx-body">{children}</div>}
    </div>
  );
}
