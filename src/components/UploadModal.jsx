'use client';

import React, { useEffect, useRef, useState } from 'react';
import { UploadCloud, X, Loader2, Building2, ShieldCheck, Check, Paperclip } from 'lucide-react';
import { Modal, FileGlyph, formatBytes } from './ui';
import { DEPARTMENTS } from '@/lib/departments';

const detectCategory = (fileName) => {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return 'PDF';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'EXCEL';
  if (['ppt', 'pptx'].includes(ext)) return 'PPT';
  if (['doc', 'docx', 'txt', 'rtf', 'md'].includes(ext)) return 'WORD';
  if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(ext)) return 'IMAGE';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'ARCHIVE';
  return 'OTHER';
};

export function UploadModal({ open, onClose, initialFiles, defaultDepartment, task, maxBytes, onUpload }) {
  const inputRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [department, setDepartment] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFiles(initialFiles ? Array.from(initialFiles) : []);
    setDepartment(defaultDepartment || '');
    setError('');
    setBusy(false);
    setProgress({ done: 0, total: 0 });
  }, [open, initialFiles, defaultDepartment]);

  const addFiles = (list) => {
    const incoming = Array.from(list || []);
    const tooBig = incoming.find((f) => f.size > maxBytes);
    if (tooBig) {
      setError(`"${tooBig.name}" is ${formatBytes(tooBig.size)} — the limit is ${formatBytes(maxBytes)} per file.`);
      return;
    }
    setError('');
    setFiles((prev) => {
      const key = (f) => `${f.name}-${f.size}`;
      const seen = new Set(prev.map(key));
      return [...prev, ...incoming.filter((f) => !seen.has(key(f)))];
    });
  };

  const selectedDept = DEPARTMENTS.find((d) => d.name === department);
  const totalSize = files.reduce((a, f) => a + f.size, 0);

  const submit = async () => {
    if (!department) return setError('Choose which department vault to submit to.');
    if (!files.length) return setError('Add at least one file.');
    setBusy(true);
    setError('');
    try {
      await onUpload(files, department, task?.id, (done) => setProgress({ done, total: files.length }));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      width="max-w-3xl"
      icon={
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-50 text-accent-600 ring-1 ring-inset ring-accent-100">
          <UploadCloud className="h-4 w-4" />
        </span>
      }
      title={task ? `Fulfil ${task.taskCode}` : 'Submit documents for review'}
      subtitle={
        task
          ? task.title
          : 'Upload to any department vault. Only that department’s HOD can approve or disapprove it.'
      }
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn-primary" onClick={submit} disabled={busy || !files.length || !department}>
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading {progress.done}/{progress.total}
              </>
            ) : (
              <>
                <UploadCloud className="h-4 w-4" />
                Submit {files.length > 1 ? `${files.length} files` : 'for review'}
              </>
            )}
          </button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-[1.1fr_1fr]">
        {/* Department vault picker */}
        <div>
          <p className="label flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-stone-400" /> Department vault <span className="text-rose-600">*</span>
          </p>
          <div className="grid max-h-[340px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {DEPARTMENTS.map((d) => {
              const active = department === d.name;
              return (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => setDepartment(d.name)}
                  disabled={busy}
                  className={`group relative rounded-lg border px-3 py-2 text-left transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'border-accent-300 bg-accent-50/70 ring-1 ring-accent-200'
                      : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`num rounded px-1 py-px font-mono text-[10px] font-medium ${
                        active ? 'bg-accent-600 text-white' : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {d.code}
                    </span>
                    <span className={`truncate text-[13px] font-medium ${active ? 'text-accent-900' : 'text-stone-800'}`}>
                      {d.name}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate pl-0.5 text-[11px] text-stone-500">HOD: {d.hod}</p>
                  {active && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-accent-600" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Files */}
        <div className="flex flex-col">
          <p className="label flex items-center gap-1.5">
            <Paperclip className="h-3.5 w-3.5 text-stone-400" /> Files <span className="text-rose-600">*</span>
          </p>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            onClick={() => !busy && inputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors duration-150 ${
              dragging ? 'border-accent-400 bg-accent-50/60' : 'border-stone-300 bg-stone-50/60 hover:border-stone-400'
            }`}
          >
            <UploadCloud className={`mb-1.5 h-6 w-6 ${dragging ? 'text-accent-500' : 'text-stone-400'}`} />
            <p className="text-[13px] font-medium text-stone-700">Drop files or click to browse</p>
            <p className="mt-0.5 text-xs text-stone-500">Any format · up to {formatBytes(maxBytes)} each</p>
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {files.length > 0 && (
            <ul className="mt-3 max-h-[170px] space-y-1.5 overflow-y-auto">
              {files.map((f, i) => (
                <li
                  key={`${f.name}-${f.size}`}
                  className="flex items-center gap-2.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 animate-fade-in"
                >
                  <FileGlyph category={detectCategory(f.name)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-stone-800">{f.name}</p>
                    <p className="num text-[11px] text-stone-500">{formatBytes(f.size)}</p>
                  </div>
                  {busy ? (
                    i < progress.done ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : i === progress.done ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-stone-400" />
                    ) : null
                  ) : (
                    <button
                      onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                      className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
                      aria-label={`Remove ${f.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {selectedDept && (
            <div className="mt-auto pt-4">
              <div className="flex items-start gap-2 rounded-lg bg-stone-50 px-3 py-2.5 text-xs text-stone-600">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-500" />
                <p>
                  {files.length ? (
                    <>
                      <span className="num">{files.length}</span> file{files.length > 1 ? 's' : ''} (
                      <span className="num">{formatBytes(totalSize)}</span>) will go to{' '}
                    </>
                  ) : (
                    'Files will go to '
                  )}
                  <strong className="font-medium text-stone-800">{selectedDept.name}</strong> as{' '}
                  <em className="not-italic font-medium text-amber-700">Pending review</em>. Only{' '}
                  <strong className="font-medium text-stone-800">{selectedDept.hod}</strong> can decide.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
      )}
    </Modal>
  );
}
