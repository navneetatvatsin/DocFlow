'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, ClipboardList, File, Loader2, Save, Send, UploadCloud, X } from 'lucide-react';
import { createDocument } from '@/lib/docflow/actions';
import { DEPARTMENT_NAMES, fileExt } from '@/lib/docflow/constants';
import { DeptTag, PageHeader, formatBytes, useAction, useToast } from './ui';

const TYPES = [
  { key: 'GENERAL', label: 'Any file', icon: File, hint: 'PDF, Excel, Word, photo, CAD…' },
  { key: 'DESIGN_DRAWING', label: 'Design drawing', icon: FileText, hint: 'Adds drawing number, revision, scale' },
  { key: 'MATERIAL_REQUISITION', label: 'Material requisition', icon: ClipboardList, hint: 'Item, quantity and date needed' },
];
const MAX = 4 * 1024 * 1024;
const titleFromFile = (name) => name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();

export default function NewDocumentForm({ user, projects, hods, initialType }) {
  const router = useRouter();
  const toast = useToast();
  const { run, busyKey } = useAction();
  const inputRef = useRef(null);
  const [type, setType] = useState(initialType);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [drag, setDrag] = useState(false);
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [sendTo, setSendTo] = useState(user.department);
  const project = projects.find((p) => p.id === projectId);

  const pick = (f) => {
    if (!f) return;
    if (f.size > MAX) {
      toast({ type: 'error', text: `${f.name} is ${formatBytes(f.size)}. Files must be 4 MB or smaller.` });
      return;
    }
    setFile(f);
    if (!titleTouched || !title) setTitle(titleFromFile(f.name));
  };

  const submit = (send) => (e) => {
    e?.preventDefault?.();
    const form = document.getElementById('new-doc-form');
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    fd.set('docType', type);
    fd.set('title', title);
    fd.set('sendTo', sendTo);
    fd.set('send', send ? '1' : '0');
    fd.delete('file');
    if (file) fd.set('file', file);
    if (!file && !title.trim() && type !== 'MATERIAL_REQUISITION') {
      toast({ type: 'error', text: 'Attach a file or type a title.' });
      return;
    }
    run(() => createDocument(fd), { key: send ? 'send' : 'draft', onSuccess: (res) => router.push(`/documents/${res.id}`) });
  };

  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <PageHeader title="Upload a document" subtitle={`${user.name} · ${user.department}`} />
      <form id="new-doc-form" onSubmit={submit(true)} className="space-y-4">
        {/* File */}
        <section className="card p-4 sm:p-5">
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed px-4 py-8 text-center transition-colors ${
              drag ? 'border-brand bg-brand-soft' : 'border-line-strong hover:border-brand'
            }`}
          >
            {file ? (
              <div className="flex w-full max-w-md items-center gap-3 text-left">
                <span className="flex h-11 w-10 shrink-0 items-center justify-center rounded border border-line-strong bg-surface-2 font-mono text-[10px] font-bold text-muted">
                  {fileExt(file.name).slice(0, 4)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-fg">{file.name}</span>
                  <span className="block text-[12px] text-subtle">{formatBytes(file.size)} · click to change</span>
                </span>
                <button
                  type="button"
                  className="btn-ghost p-1.5"
                  aria-label="Remove file"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    if (inputRef.current) inputRef.current.value = '';
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <UploadCloud className="h-8 w-8 text-subtle" />
                <p className="mt-2 text-[14px] font-medium text-fg">Drop a file here, or click to choose</p>
                <p className="mt-0.5 text-[12px] text-subtle">Any type: PDF, Excel, Word, JPG/PNG, DWG, ZIP… up to 4 MB</p>
              </>
            )}
            <input ref={inputRef} type="file" name="file" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </div>

          <div className="mt-4">
            <label className="label" htmlFor="title">
              Title <span className="font-normal text-subtle">(optional, taken from the file name)</span>
            </label>
            <input
              id="title"
              className="input"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setTitleTouched(true);
              }}
              placeholder={type === 'MATERIAL_REQUISITION' ? 'Leave blank to use the item name' : 'e.g. Concourse level column layout'}
            />
          </div>
        </section>

        {/* Send to */}
        <section className="card p-4 sm:p-5">
          <h2 className="section-title">Send to</h2>
          <p className="mt-0.5 text-[12.5px] text-muted">Only the HOD of the department you pick can approve or reject this.</p>
          <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {DEPARTMENT_NAMES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSendTo(d)}
                className={`flex flex-col items-start rounded-md border px-3 py-2 text-left cursor-pointer ${sendTo === d ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-strong'}`}
              >
                <DeptTag name={d} />
                <span className="mt-0.5 text-[12px] text-muted">{hods[d]?.name || 'No HOD assigned'}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Details */}
        <section className="card space-y-3 p-4 sm:p-5">
          <h2 className="section-title">Details</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {TYPES.map(({ key, label, icon: Icon, hint }) => (
              <button
                key={key}
                type="button"
                onClick={() => setType(key)}
                className={`flex items-start gap-2.5 rounded-md border p-2.5 text-left cursor-pointer ${type === key ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-strong'}`}
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${type === key ? 'text-brand' : 'text-muted'}`} />
                <span>
                  <span className="block text-[13px] font-medium text-fg">{label}</span>
                  <span className="block text-[11.5px] text-subtle">{hint}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="projectId">Project</label>
              <select id="projectId" name="projectId" className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="siteId">Site</label>
              <select id="siteId" name="siteId" className="input" key={projectId}>
                {project?.sites.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.city}</option>)}
              </select>
            </div>
          </div>
          {type === 'MATERIAL_REQUISITION' && (
            <>
              <div>
                <label className="label" htmlFor="item">Item</label>
                <input id="item" name="item" className="input" required placeholder="e.g. TMT bars Fe550D, 16 mm" />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label" htmlFor="qty">Quantity</label>
                  <input id="qty" name="qty" type="number" min="1" step="any" className="input" required />
                </div>
                <div>
                  <label className="label" htmlFor="unit">Unit</label>
                  <select id="unit" name="unit" className="input">
                    {['MT', 'nos', 'cum', 'bags', 'm', 'sqm', 'kg', 'litres'].map((u) => <option key={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="requiredDate">Required on site</label>
                  <input id="requiredDate" name="requiredDate" type="date" className="input" required />
                </div>
              </div>
            </>
          )}
          {type === 'DESIGN_DRAWING' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="discipline">Discipline</label>
                <select id="discipline" name="discipline" className="input">
                  {['Structural', 'Architectural', 'MEP', 'Civil', 'Electrical'].map((d) => <option key={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="revision">Revision</label>
                <input id="revision" name="revision" className="input" defaultValue="A" />
              </div>
              <div>
                <label className="label" htmlFor="scale">Scale</label>
                <input id="scale" name="scale" className="input" defaultValue="1:100" />
              </div>
            </div>
          )}
          <div>
            <label className="label" htmlFor="description">Note for the HOD (optional)</label>
            <textarea id="description" name="description" rows={2} className="input" placeholder="Anything they should know" />
          </div>
        </section>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" disabled={!!busyKey} onClick={submit(false)}>
            {busyKey === 'draft' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save as draft
          </button>
          <button type="submit" className="btn-primary" disabled={!!busyKey}>
            {busyKey === 'send' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send to {sendTo} HOD
          </button>
        </div>
      </form>
    </div>
  );
}
