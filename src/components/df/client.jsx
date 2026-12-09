'use client';

import React, { createContext, useCallback, useContext, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, XCircle, X, Mail, MessageCircle } from 'lucide-react';

export function Modal({ open, onClose, title, subtitle, children, footer, width = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={onClose} />
      <div role="dialog" aria-modal="true" className={`relative flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-t-xl border border-line bg-surface shadow-pop animate-rise-in sm:rounded-xl`}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-fg">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="btn-ghost -mr-2 -mt-1 p-1.5" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-surface-2 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// ── Toasts ───────────────────────────────────────────────────────────────

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((t) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((all) => [...all.slice(-3), { id, ...t }]);
    setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), t.type === 'error' ? 6500 : 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto rounded-lg border border-line bg-surface px-3.5 py-3 shadow-pop animate-toast-in">
            <div className="flex items-start gap-2.5">
              {t.type === 'error' ? (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green" />
              )}
              <p className="flex-1 text-[13px] leading-snug text-fg">{t.text}</p>
              <button onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))} className="text-subtle hover:text-fg cursor-pointer" aria-label="Dismiss">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {t.alert && (
              <div className="mt-2 flex items-center gap-3 pl-[26px] text-[11.5px] text-muted">
                <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> Email sent</span>
                <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" /> WhatsApp alert sent</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Runs a server action, toasts its result and refreshes server data. */
export function useAction() {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyKey, setBusyKey] = useState(null);
  const run = useCallback(
    async (fn, { key = 'default', onSuccess, silent = false } = {}) => {
      setBusyKey(key);
      try {
        const res = await fn();
        if (!res?.ok) {
          toast({ type: 'error', text: res?.error || 'Something went wrong.' });
          return res;
        }
        if (!silent && res.message) toast({ text: res.message, alert: res.alert });
        onSuccess?.(res);
        startTransition(() => router.refresh());
        return res;
      } catch {
        toast({ type: 'error', text: 'Network error. Please try again.' });
        return { ok: false };
      } finally {
        setBusyKey(null);
      }
    },
    [toast, router]
  );
  return { run, busyKey, refreshing: pending };
}
