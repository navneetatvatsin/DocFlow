'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, ClipboardList, Loader2, Save } from 'lucide-react';
import { createDocument } from '@/lib/docflow/actions';
import { DEFAULT_WORKFLOWS } from '@/lib/docflow/constants';
import { DeptTag, PageHeader, useAction } from './ui';

const TYPES = [
  { key: 'DESIGN_DRAWING', label: 'Design Drawing', icon: FileText, hint: 'GA, structural, MEP and shop drawings' },
  { key: 'MATERIAL_REQUISITION', label: 'Material Requisition', icon: ClipboardList, hint: 'Request material for a site' },
];

export default function NewDocumentForm({ user, projects, initialType }) {
  const router = useRouter();
  const { run, busyKey } = useAction();
  const [type, setType] = useState(initialType);
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const project = projects.find((p) => p.id === projectId);
  const route = DEFAULT_WORKFLOWS[type].map((s) => s.department);
  if (route[0] !== user.department) route.unshift(user.department);

  const submit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set('docType', type);
    if (type === 'MATERIAL_REQUISITION') fd.set('title', `MR ${fd.get('item') || ''}`);
    const f = fd.get('file');
    if (f && typeof f === 'object' && f.size === 0) fd.delete('file');
    run(() => createDocument(fd), { key: 'create', onSuccess: (res) => router.push(`/documents/${res.id}`) });
  };

  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <PageHeader title="New document" subtitle={`Raised by ${user.name} · ${user.department}. Saved as a draft until you send it to your HOD.`} />
      <form onSubmit={submit} className="space-y-4">
        <section className="card p-4 sm:p-5">
          <h2 className="section-title">Document type</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {TYPES.map(({ key, label, icon: Icon, hint }) => (
              <button
                key={key}
                type="button"
                onClick={() => setType(key)}
                className={`flex items-start gap-3 rounded-md border p-3 text-left cursor-pointer ${type === key ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-strong'}`}
              >
                <Icon className={`mt-0.5 h-5 w-5 ${type === key ? 'text-brand' : 'text-muted'}`} />
                <span>
                  <span className="block text-[13.5px] font-medium text-fg">{label}</span>
                  <span className="block text-[12px] text-subtle">{hint}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px] text-subtle">
            <span>Approval route:</span>
            {route.map((d, i) => (
              <React.Fragment key={d + i}>
                {i > 0 && <span>→</span>}
                <DeptTag name={d} short />
              </React.Fragment>
            ))}
          </div>
        </section>

        <section className="card space-y-3 p-4 sm:p-5">
          <h2 className="section-title">Details</h2>
          {type === 'DESIGN_DRAWING' && (
            <div>
              <label className="label" htmlFor="title">Drawing title</label>
              <input id="title" name="title" className="input" required minLength={4} placeholder="e.g. Concourse level – column layout, grid A–F" />
            </div>
          )}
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
          {type === 'MATERIAL_REQUISITION' ? (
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
          ) : (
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
            <label className="label" htmlFor="description">Notes (optional)</label>
            <textarea id="description" name="description" rows={3} className="input" placeholder="Anything reviewers should know" />
          </div>
          <div>
            <label className="label" htmlFor="file">Attachment (PDF or image, up to 4 MB, optional)</label>
            <input id="file" name="file" type="file" accept=".pdf,image/*,.xlsx,.docx,.dwg" className="input py-1.5 file:mr-3 file:rounded file:border-0 file:bg-surface-2 file:px-2 file:py-1 file:text-[12.5px]" />
          </div>
        </section>

        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => router.back()}>Cancel</button>
          <button className="btn-primary" disabled={busyKey === 'create'}>
            {busyKey === 'create' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save draft
          </button>
        </div>
      </form>
    </div>
  );
}
