'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Lock, ArrowLeft, Send, Loader2, CheckCircle2 } from 'lucide-react';
import { requestAccess } from '@/lib/docflow/actions';
import { DeptTag, useAction } from './ui';

export default function AccessRestricted({ doc, requestPending, user }) {
  const { run, busyKey } = useAction();
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState(requestPending);

  return (
    <div className="mx-auto max-w-lg py-6 sm:py-12">
      <Link href="/documents" className="inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-fg">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to documents
      </Link>
      <div className="card mt-4 p-6 text-center sm:p-8">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full tone-amber">
          <Lock className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-[18px] font-semibold text-fg">Access restricted</h1>
        <p className="mt-1.5 text-[13.5px] text-muted">
          <span className="font-mono text-[12.5px]">{doc.docCode}</span> belongs to <DeptTag name={doc.department} />. Your department (
          {user.department}) doesn&apos;t have access to these documents.
        </p>
        <div className="mt-4 rounded-md border border-line bg-surface-2 px-3 py-2 text-left text-[12.5px] text-muted">
          <p><span className="text-subtle">Project:</span> {doc.projectName}</p>
          <p><span className="text-subtle">Title:</span> {doc.title}</p>
        </div>

        {sent ? (
          <div className="mt-5 flex items-center justify-center gap-2 rounded-md tone-green px-3 py-2.5 text-[13px]">
            <CheckCircle2 className="h-4 w-4" /> Request sent. The Admin has been notified and you&apos;ll hear back here.
          </div>
        ) : (
          <div className="mt-5 text-left">
            <label className="label" htmlFor="reason">Why do you need it? (optional)</label>
            <textarea id="reason" rows={2} className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Need the drawing to raise the fabrication PO" />
            <button
              className="btn-primary mt-3 w-full"
              disabled={busyKey === 'req'}
              onClick={() => run(() => requestAccess(doc.id, reason), { key: 'req', onSuccess: () => setSent(true) })}
            >
              {busyKey === 'req' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Request access
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
