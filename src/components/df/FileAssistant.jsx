'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, Send, X, Loader2, ArrowRight, Lock } from 'lucide-react';
import { fileExt } from '@/lib/docflow/constants';
import { StatusBadge, timeAgo } from './ui';

const SUGGESTIONS = ['Pending PDFs', 'Excel files this week', 'Rejected documents', 'Photos from Pune', 'My drafts', 'Overdue for Procurement'];

/** Floating "find a file" assistant. Ask in plain words; it searches what you can see. */
export default function FileAssistant() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Hi! Tell me what you are looking for, e.g. “pending excel from procurement” or “drawings sent to quality”.' },
  ]);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  const ask = async (q) => {
    const query = q.trim();
    if (!query || busy) return;
    setText('');
    setMessages((m) => [...m, { from: 'me', text: query }]);
    setBusy(true);
    try {
      const res = await fetch(`/api/df/find?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const lead = data.total
        ? `Found ${data.total} file${data.total === 1 ? '' : 's'}${data.understood.length ? ` (${data.understood.join(', ')})` : ''}.${data.total > 8 ? ' Showing the best 8.' : ''}`
        : `Nothing found${data.understood.length ? ` for ${data.understood.join(', ')}` : ''}. Try fewer words, or a file type like “pdf” or “excel”.`;
      setMessages((m) => [...m, { from: 'bot', text: lead, results: data.results, q: query }]);
    } catch (e) {
      setMessages((m) => [...m, { from: 'bot', text: e.message || 'Could not search right now. Try again.' }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Find a file"
          className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-brand p-3 text-[13px] font-medium text-brand-fg shadow-pop hover:opacity-95 cursor-pointer sm:px-4"
          aria-label="Open file finder"
        >
          <Bot className="h-5 w-5" /> <span className="hidden sm:inline">Find a file</span>
        </button>
      )}
      {open && (
        <div className="fixed inset-x-2 bottom-2 z-40 flex max-h-[75vh] flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-pop animate-rise-in sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-[380px]">
          <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft"><Bot className="h-4 w-4 text-brand" /></span>
            <div className="flex-1">
              <p className="text-[13.5px] font-semibold text-fg">File finder</p>
              <p className="text-[11px] text-subtle">Locked files can be opened by requesting access</p>
            </div>
            <button onClick={() => setOpen(false)} className="btn-ghost p-1.5" aria-label="Close"><X className="h-4 w-4" /></button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
            {messages.map((m, i) => (
              <div key={i} className={m.from === 'me' ? 'flex justify-end' : ''}>
                <div className={`max-w-[92%] rounded-lg px-3 py-2 text-[13px] ${m.from === 'me' ? 'bg-brand text-brand-fg' : 'bg-surface-2 text-fg'}`}>
                  {m.text}
                </div>
                {m.results?.length > 0 && (
                  <ul className="mt-1.5 divide-y divide-line overflow-hidden rounded-md border border-line">
                    {m.results.map((r) => (
                      <li key={r.id}>
                        <Link href={`/documents/${r.id}`} onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-2.5 py-2 hover:bg-surface-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-line bg-surface-2 font-mono text-[8.5px] font-bold text-muted">
                            {fileExt(r.fileName).slice(0, 4)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-medium text-fg">{r.title}</span>
                            <span className="block truncate text-[11px] text-subtle">
                              {r.locked && <Lock className="mr-1 inline h-3 w-3" />}
                              {r.docCode} · {r.sentTo ? `to ${r.sentTo}` : r.department} · {timeAgo(r.updatedAt)}
                            </span>
                          </span>
                          <StatusBadge status={r.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {m.results?.length > 0 && (
                  <Link href={`/documents?q=${encodeURIComponent(m.q)}`} onClick={() => setOpen(false)} className="mt-1 inline-flex items-center gap-1 text-[12px] text-brand hover:underline">
                    Open in Documents <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            ))}
            {busy && <Loader2 className="h-4 w-4 animate-spin text-subtle" />}
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => ask(s)} className="rounded-full border border-line-strong px-2.5 py-1 text-[12px] text-muted hover:border-brand hover:text-fg cursor-pointer">
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(text);
            }}
            className="flex gap-2 border-t border-line p-2.5"
          >
            <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. approved drawings for Kolkata" className="input py-1.5" />
            <button className="btn-primary px-3" disabled={!text.trim() || busy} aria-label="Search"><Send className="h-4 w-4" /></button>
          </form>
        </div>
      )}
    </>
  );
}
