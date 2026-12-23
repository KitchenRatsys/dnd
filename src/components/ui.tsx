import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import { OnBack, stepsBackTo } from '../lib/back';

/** Returns to `back` through the history when the player came from there, so the device's back button never bounces between two pages. */
export function Header({ title, back, actions }: { title: ReactNode; back?: string | true; actions?: ReactNode }) {
  const nav = useNavigate();
  return (
    <>
      {back && (typeof back === 'string'
        ? <Link className="back" to={back} onClick={(e) => { const n = stepsBackTo(back); if (n) { e.preventDefault(); nav(-n); } }}>‹ Back</Link>
        : <button className="back" onClick={() => nav(-1)}>‹ Back</button>)}
      <div className="hd">
        <h1>{title}</h1>
        {actions && <div className="acts">{actions}</div>}
      </div>
    </>
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`tg ${on ? 'on' : ''}`} disabled={disabled} onClick={() => onChange(!on)} />;
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="shade" onClick={onClose}>
      <OnBack run={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {title && <div className="row sp"><h2>{title}</h2><button className="btn sm ghost" onClick={onClose} aria-label="Close">✕</button></div>}
        {children}
      </div>
    </div>
  );
}

/** Small stepper: − value + */
export function Stepper({ value, onChange, min = -Infinity, max = Infinity, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div className="row" style={{ gap: 6 }} aria-label={label}>
      <button className="btn sm" aria-label={`Lower ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <b style={{ minWidth: 26, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{value}</b>
      <button className="btn sm" aria-label={`Raise ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </div>
  );
}

// Toasts
const useToastStore = create<{ msg: string | null; show(m: string): void }>((set) => {
  let t: ReturnType<typeof setTimeout> | undefined;
  return {
    msg: null,
    show(msg) {
      set({ msg });
      clearTimeout(t);
      t = setTimeout(() => set({ msg: null }), 3200);
    },
  };
});
export const toast = (m: string) => useToastStore.getState().show(m);
export function Toaster() {
  const msg = useToastStore((s) => s.msg);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}

/** Confirm via a bottom sheet instead of window.confirm. */
const useConfirm = create<{ q: { text: string; ok: string; resolve: (v: boolean) => void } | null }>(() => ({ q: null }));
export function confirmSheet(text: string, ok = 'OK'): Promise<boolean> {
  return new Promise((resolve) => useConfirm.setState({ q: { text, ok, resolve } }));
}
export function ConfirmHost() {
  const q = useConfirm((s) => s.q);
  const done = (v: boolean) => {
    q?.resolve(v);
    useConfirm.setState({ q: null });
  };
  return (
    <Sheet open={!!q} onClose={() => done(false)}>
      <p style={{ marginTop: 0 }}>{q?.text}</p>
      <div className="row">
        <button className="btn grow" onClick={() => done(false)}>Cancel</button>
        <button className="btn pri grow" onClick={() => done(true)}>{q?.ok}</button>
      </div>
    </Sheet>
  );
}

export function useDebounced<T>(value: T, ms = 150): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
