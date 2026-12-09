'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, CircleX, CircleCheck, Inbox } from 'lucide-react';
import { timeAgo } from './ui';

export function useClickOutside(ref, handler, active) {
  useEffect(() => {
    if (!active) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) handler();
    };
    const onKey = (e) => e.key === 'Escape' && handler();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, handler, active]);
}

export function NotificationBell({ notifications, onOpenDoc, onMarkRead }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false), open);

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`relative flex h-9 w-9 items-center justify-center rounded-lg border transition-colors duration-150 cursor-pointer ${
          open ? 'border-stone-300 bg-stone-100' : 'border-stone-200 bg-white hover:bg-stone-50'
        }`}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
      >
        <Bell className="h-4 w-4 text-stone-600" />
        {unread > 0 && (
          <span className="num absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-[400px] overflow-hidden rounded-xl border border-stone-200 bg-white shadow-panel animate-drop-in">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-stone-900">Notifications</p>
              <p className="text-xs text-stone-500">
                {unread ? `${unread} unread` : 'You are all caught up'}
              </p>
            </div>
            {unread > 0 && (
              <button onClick={() => onMarkRead(null)} className="btn-ghost px-2 py-1 text-xs">
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <Inbox className="mb-2 h-8 w-8 text-stone-300" />
                <p className="text-sm font-medium text-stone-700">No notifications yet</p>
                <p className="mt-0.5 text-xs text-stone-500">
                  You&apos;ll be notified here when a HOD reviews your documents.
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const rejected = n.type === 'DOC_REJECTED';
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (!n.read) onMarkRead([n.id]);
                      if (n.documentId) onOpenDoc(n.documentId);
                      setOpen(false);
                    }}
                    className={`flex w-full gap-3 border-b border-stone-100 px-4 py-3 text-left transition-colors duration-150 last:border-0 hover:bg-stone-50 cursor-pointer ${
                      n.read ? '' : 'bg-accent-50/30'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        rejected ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
                      }`}
                    >
                      {rejected ? <CircleX className="h-4 w-4" /> : <CircleCheck className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[13px] font-medium text-stone-900">{n.title}</p>
                        {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent-500" />}
                      </div>
                      <p className="mt-0.5 text-xs leading-snug text-stone-600">{n.message}</p>
                      {rejected && (n.category || n.comment) && (
                        <div className="mt-2 rounded-lg border border-rose-100 bg-rose-50/60 px-2.5 py-2">
                          {n.category && (
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                              {n.category}
                            </p>
                          )}
                          {n.comment && (
                            <p className="mt-0.5 line-clamp-3 text-xs leading-snug text-rose-900/80">“{n.comment}”</p>
                          )}
                        </div>
                      )}
                      <p className="mt-1.5 text-[11px] text-stone-400">{timeAgo(n.createdAt)}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
