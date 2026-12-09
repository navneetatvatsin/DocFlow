'use client';

import React from 'react';
import {
  X,
  Download,
  Trash2,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Lock,
  ShieldCheck,
  MessageSquareWarning,
  Loader2,
  UploadCloud,
  Building2,
} from 'lucide-react';
import { FileGlyph, StatusBadge, Avatar, formatBytes, formatDate, timeAgo, useEscape } from './ui';
import { getDepartment } from '@/lib/departments';

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-[13px]">
      <span className="text-stone-500">{label}</span>
      <span className="text-right font-medium text-stone-800">{children}</span>
    </div>
  );
}

export function DocumentDrawer({
  doc,
  currentUser,
  review,
  busy,
  canMoveToDustbin,
  isAdmin,
  onClose,
  onApprove,
  onDisapprove,
  onDelete,
  onRestore,
  onPurge,
  onResubmit,
}) {
  useEscape(onClose, Boolean(doc));
  if (!doc) return null;

  const dept = getDepartment(doc.department);
  const isMine = doc.uploadedById === currentUser.id;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-stone-900/20 animate-fade-in" onClick={onClose} />
      <aside
        role="dialog"
        aria-label={doc.fileName}
        className="relative flex h-full w-full max-w-[460px] flex-col border-l border-stone-200 bg-white shadow-panel animate-slide-in-right"
      >
        {/* Header */}
        <div className="flex items-start gap-3 border-b border-stone-100 px-5 py-4">
          <FileGlyph category={doc.category} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="num font-mono text-[11px] font-medium text-accent-600">{doc.docCode}</p>
            <h2 className="mt-0.5 break-words font-heading text-[15px] font-semibold leading-snug text-stone-900">
              {doc.fileName}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={doc.status} />
              {doc.deletedAt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600 ring-1 ring-inset ring-stone-200">
                  <Trash2 className="h-3 w-3" /> In Recently Deleted
                </span>
              )}
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost -mr-2 p-1.5" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Disapproval feedback — most important thing for an uploader */}
          {doc.status === 'REJECTED' && (doc.reviewComment || doc.reviewCategory) && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="flex items-center gap-2 text-rose-800">
                <MessageSquareWarning className="h-4 w-4" />
                <p className="text-[13px] font-semibold">HOD feedback</p>
                {doc.reviewCategory && (
                  <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-inset ring-rose-200">
                    {doc.reviewCategory}
                  </span>
                )}
              </div>
              {doc.reviewComment && (
                <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-rose-950/80">
                  {doc.reviewComment}
                </p>
              )}
              <p className="mt-2.5 text-xs text-rose-700/80">
                {doc.reviewedBy} · {timeAgo(doc.reviewedAt)}
              </p>
              {isMine && onResubmit && (
                <button onClick={() => onResubmit(doc)} className="btn-outline mt-3 w-full">
                  <UploadCloud className="h-4 w-4" /> Upload a corrected version
                </button>
              )}
            </div>
          )}

          {/* Preview */}
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
            {doc.category === 'IMAGE' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/files/${doc.id}?inline=1`}
                alt={doc.fileName}
                className="h-56 w-full bg-stone-900 object-contain"
              />
            ) : doc.category === 'PDF' ? (
              <iframe src={`/api/files/${doc.id}?inline=1`} title={doc.fileName} className="h-64 w-full bg-white" />
            ) : (
              <div className="flex h-36 flex-col items-center justify-center gap-2 text-center">
                <FileGlyph category={doc.category} size="lg" />
                <p className="text-xs text-stone-500">Preview not available — download to open.</p>
              </div>
            )}
          </div>

          {/* Review panel */}
          {!doc.deletedAt && (
            <div className="rounded-xl border border-stone-200 p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent-600" />
                <p className="text-[13px] font-semibold text-stone-900">HOD review</p>
              </div>
              <div className="mt-3 flex items-center gap-2.5">
                <Avatar name={dept?.hod || '?'} size="sm" />
                <div className="min-w-0 text-xs">
                  <p className="font-medium text-stone-800">{dept?.hod || 'Unassigned'}</p>
                  <p className="text-stone-500">Sole reviewer for {doc.department || 'this vault'}</p>
                </div>
              </div>

              {doc.status === 'PENDING_REVIEW' ? (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      className="btn-approve"
                      disabled={!review.canReview || busy}
                      onClick={() => onApprove(doc)}
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ThumbsUp className="h-4 w-4" />}
                      Approve
                    </button>
                    <button
                      className="btn-reject"
                      disabled={!review.canReview || busy}
                      onClick={() => onDisapprove(doc)}
                    >
                      <ThumbsDown className="h-4 w-4" />
                      Disapprove
                    </button>
                  </div>
                  {!review.canReview && (
                    <p className="mt-2.5 flex items-start gap-1.5 text-xs text-stone-500">
                      <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                      {review.reason}
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-3 text-xs text-stone-600">
                  {doc.status === 'APPROVED' ? 'Approved' : 'Disapproved'} by{' '}
                  <strong className="font-medium text-stone-800">{doc.reviewedBy || 'HOD'}</strong>
                  {doc.reviewedAt ? ` on ${formatDate(doc.reviewedAt)}` : ''}.
                </p>
              )}
            </div>
          )}

          {/* Metadata */}
          <div>
            <p className="eyebrow mb-1">Details</p>
            <div className="divide-y divide-stone-100">
              <Row label="Department vault">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-stone-400" />
                  {doc.department || '—'}
                </span>
              </Row>
              <Row label="Uploaded by">
                <span className="inline-flex items-center gap-1.5">
                  <Avatar name={doc.uploadedBy} size="sm" />
                  {doc.uploadedBy}
                  {isMine && <span className="text-xs font-normal text-stone-400">(you)</span>}
                </span>
              </Row>
              <Row label="Upload date">
                <span className="num">{formatDate(doc.uploadedAtFull || doc.uploadedAt)}</span>
              </Row>
              <Row label="Size">
                <span className="num">{formatBytes(doc.sizeBytes)}</span>
              </Row>
              <Row label="Version">
                <span className="num">v{doc.version}</span>
              </Row>
              {doc.linkedTaskCode && <Row label="Fulfils task">{doc.linkedTaskCode}</Row>}
              {doc.deletedAt && (
                <Row label="Deleted on">
                  <span className="num text-rose-700">{doc.deletedAt}</span>
                </Row>
              )}
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex gap-2 border-t border-stone-100 bg-stone-50/60 px-5 py-3">
          <a href={`/api/files/${doc.id}`} className="btn-primary flex-1">
            <Download className="h-4 w-4" /> Download
          </a>
          {doc.deletedAt
            ? isAdmin && (
                <>
                  <button className="btn-outline" onClick={() => onRestore([doc.id])} disabled={busy}>
                    <RotateCcw className="h-4 w-4" /> Restore
                  </button>
                  <button className="btn-reject" onClick={() => onPurge([doc.id])} disabled={busy}>
                    Purge
                  </button>
                </>
              )
            : canMoveToDustbin && (
                <button
                  className="btn-outline hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  onClick={() => onDelete([doc.id])}
                  disabled={busy}
                  aria-label="Move to Recently Deleted"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
        </div>
      </aside>
    </div>
  );
}
