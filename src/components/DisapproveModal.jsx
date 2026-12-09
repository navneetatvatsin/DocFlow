'use client';

import React, { useEffect, useState } from 'react';
import { ThumbsDown, Loader2, Info, Check } from 'lucide-react';
import { Modal, FileGlyph, Avatar } from './ui';
import { DISAPPROVAL_CATEGORIES, MIN_DISAPPROVAL_COMMENT } from '@/lib/departments';

export function DisapproveModal({ doc, onClose, onSubmit }) {
  const [category, setCategory] = useState('');
  const [comment, setComment] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setCategory('');
    setComment('');
    setTouched(false);
    setError('');
    setSubmitting(false);
  }, [doc?.id]);

  const trimmed = comment.trim();
  const commentValid = trimmed.length >= MIN_DISAPPROVAL_COMMENT;
  const valid = Boolean(category) && commentValid;

  const submit = async () => {
    setTouched(true);
    if (!valid || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({ decision: 'REJECTED', category, comment: trimmed });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record disapproval.');
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(doc)}
      onClose={() => !submitting && onClose()}
      width="max-w-xl"
      icon={
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-100">
          <ThumbsDown className="h-4 w-4" />
        </span>
      }
      title="Disapprove document"
      subtitle="Your reason is sent straight to the uploader, so make it specific."
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            className="btn bg-rose-600 text-white shadow-soft hover:bg-rose-700"
            onClick={submit}
            disabled={submitting || (touched && !valid)}
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ThumbsDown className="h-4 w-4" />}
            Disapprove &amp; notify uploader
          </button>
        </>
      }
    >
      {doc && (
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3">
            <FileGlyph category={doc.category} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-stone-900">{doc.fileName}</p>
              <p className="num text-xs text-stone-500">
                {doc.docCode} · {doc.department}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-stone-600">
              <Avatar name={doc.uploadedBy} size="sm" />
              <span className="hidden sm:inline">{doc.uploadedBy}</span>
            </div>
          </div>

          <div>
            <p className="label">
              Circumstance category <span className="text-rose-600">*</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DISAPPROVAL_CATEGORIES.map((c) => {
                const active = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'border-rose-300 bg-rose-50 text-rose-800'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                    {c}
                  </button>
                );
              })}
            </div>
            {touched && !category && (
              <p className="mt-1.5 text-xs text-rose-600">Choose the circumstance that best describes the issue.</p>
            )}
          </div>

          <div>
            <label htmlFor="hod-feedback" className="label">
              Detailed HOD feedback <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="hod-feedback"
              rows={5}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder="Explain what is wrong and what the uploader must change before resubmitting. E.g. 'Section 4 is missing the signed vendor declaration; attach the countersigned copy and resubmit.'"
              className={`input resize-none leading-relaxed ${
                touched && !commentValid ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/15' : ''
              }`}
            />
            <div className="mt-1.5 flex items-center justify-between text-xs">
              <span className={touched && !commentValid ? 'text-rose-600' : 'text-stone-500'}>
                {commentValid
                  ? 'Looks good.'
                  : `At least ${MIN_DISAPPROVAL_COMMENT} characters are required.`}
              </span>
              <span className={`num ${commentValid ? 'text-emerald-600' : 'text-stone-400'}`}>
                {trimmed.length}/{MIN_DISAPPROVAL_COMMENT}+
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-stone-50 px-3 py-2.5 text-xs text-stone-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400" />
            <p>
              <strong className="font-medium text-stone-800">{doc.uploadedBy}</strong> will get a notification with
              this category and comment, and the document will be marked as disapproved. This is recorded in the audit
              trail.
            </p>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
          )}
        </div>
      )}
    </Modal>
  );
}
