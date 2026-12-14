'use client';

import React, { useState } from 'react';
import { Loader2, RotateCcw, Trash2, Eye } from 'lucide-react';
import { restoreDocument, deleteForever } from '@/lib/docflow/actions';
import { STATUS, TRASH_DAYS, fileExt } from '@/lib/docflow/constants';
import { EmptyState, Modal, formatDate, timeAgo, useAction } from './ui';

const daysLeft = (iso) => Math.max(0, TRASH_DAYS - Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));

export default function DeletedList({ docs }) {
  const { run, busyKey } = useAction();
  const [confirm, setConfirm] = useState(null);

  if (!docs.length) {
    return (
      <div className="card">
        <EmptyState icon={Trash2} title="Nothing here" body="When a HOD deletes a pending or rejected document, it shows up here and can be restored." />
      </div>
    );
  }

  return (
    <section className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="border-b border-line bg-surface-2 text-left text-[11.5px] uppercase tracking-wide text-subtle">
            <tr>
              <th className="px-3 py-2 font-medium">Document</th>
              <th className="px-3 py-2 font-medium">Was</th>
              <th className="px-3 py-2 font-medium">Deleted by</th>
              <th className="px-3 py-2 font-medium">Deleted</th>
              <th className="px-3 py-2 font-medium">Removed in</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {docs.map((d) => {
              const was = d.meta?.deleted?.status || d.status;
              return (
                <tr key={d.id} className="align-top">
                  <td className="px-3 py-2.5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-7 min-w-9 items-center justify-center rounded border border-line bg-surface-2 px-1 font-mono text-[10px] font-semibold text-muted">
                        {fileExt(d.fileName)}
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium text-fg">{d.title}</p>
                        <p className="text-[12px] text-subtle">
                          <span className="font-mono">{d.docCode}</span> · {d.uploadedBy} · sent to {d.route?.[0]?.department || '—'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={`chip tone-${STATUS[was]?.tone || 'grey'}`}>{STATUS[was]?.label || was}</span>
                  </td>
                  <td className="px-3 py-2.5 text-muted">{d.meta?.deleted?.byName || '—'}</td>
                  <td className="px-3 py-2.5 text-muted" title={formatDate(d.deletedAt, true)} suppressHydrationWarning>{timeAgo(d.deletedAt)}</td>
                  <td className="px-3 py-2.5 text-muted">{daysLeft(d.deletedAt)} days</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    <div className="flex justify-end gap-1.5">
                      {d.latestVersionId && (
                        <a href={`/api/df/file/${d.latestVersionId}`} target="_blank" rel="noreferrer" className="btn-ghost text-[12.5px]">
                          <Eye className="h-3.5 w-3.5" /> View
                        </a>
                      )}
                      {d.canManage && (
                        <>
                          <button
                            className="btn-secondary text-[12.5px]"
                            disabled={busyKey === `r-${d.id}`}
                            onClick={() => run(() => restoreDocument(d.id), { key: `r-${d.id}` })}
                          >
                            {busyKey === `r-${d.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />} Restore
                          </button>
                          <button className="btn-ghost text-[12.5px] text-red" onClick={() => setConfirm(d)}>
                            <Trash2 className="h-3.5 w-3.5" /> Delete forever
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title="Delete forever?"
        subtitle={confirm ? `${confirm.docCode} – ${confirm.title} and all its versions will be removed. This cannot be undone.` : ''}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setConfirm(null)}>Cancel</button>
            <button
              className="btn-danger"
              disabled={busyKey === 'purge'}
              onClick={() => run(() => deleteForever(confirm.id), { key: 'purge', onSuccess: () => setConfirm(null) })}
            >
              {busyKey === 'purge' && <Loader2 className="h-4 w-4 animate-spin" />} Delete forever
            </button>
          </>
        }
      />
    </section>
  );
}
