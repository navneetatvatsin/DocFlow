'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Pencil, MapPinPlus } from 'lucide-react';
import { createProject, updateProject, addSite } from '@/lib/docflow/actions';
import { Modal, useAction } from './ui';

const STATUSES = ['On track', 'At risk', 'Delayed', 'Open', 'Quote', 'On hold', 'Completed'];

const day = (iso) => (iso ? String(iso).slice(0, 10) : '');

function emptyProject() {
  const start = new Date();
  const end = new Date(start.getTime() + 365 * 24 * 3600 * 1000);
  return {
    code: '',
    name: '',
    client: '',
    location: '',
    state: '',
    value: '',
    description: '',
    status: 'On track',
    progress: 0,
    startDate: day(start.toISOString()),
    endDate: day(end.toISOString()),
  };
}

function ProjectFields({ form, setForm, isNew }) {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
        <div>
          <label className="label" htmlFor="p-code">Project code</label>
          {isNew ? (
            <input id="p-code" className="input font-mono" placeholder="Auto" value={form.code} onChange={set('code')} />
          ) : (
            <input id="p-code" className="input font-mono" value={form.code} disabled />
          )}
        </div>
        <div>
          <label className="label" htmlFor="p-name">Project name</label>
          <input id="p-name" className="input" autoFocus value={form.name} onChange={set('name')} placeholder="e.g. Metro Line 4 – Depot" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="p-client">Client</label>
          <input id="p-client" className="input" value={form.client} onChange={set('client')} />
        </div>
        <div>
          <label className="label" htmlFor="p-loc">Location (city)</label>
          <input id="p-loc" className="input" value={form.location} onChange={set('location')} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="p-value">Contract value</label>
          <input id="p-value" className="input" placeholder="e.g. ₹120 Cr" value={form.value || ''} onChange={set('value')} />
        </div>
        <div>
          <label className="label" htmlFor="p-status">Status</label>
          <select id="p-status" className="input" value={form.status} onChange={set('status')}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="p-prog">Progress %</label>
          <input id="p-prog" type="number" min="0" max="100" className="input" value={form.progress} onChange={set('progress')} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="p-start">Start date</label>
          <input id="p-start" type="date" className="input" value={form.startDate} onChange={set('startDate')} />
        </div>
        <div>
          <label className="label" htmlFor="p-end">Target date</label>
          <input id="p-end" type="date" className="input" value={form.endDate} onChange={set('endDate')} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="p-desc">Description (optional)</label>
        <textarea id="p-desc" rows={2} className="input" value={form.description || ''} onChange={set('description')} />
      </div>
    </div>
  );
}

export function NewProjectButton() {
  const router = useRouter();
  const { run, busyKey } = useAction();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyProject);
  return (
    <>
      <button className="btn-primary" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> New project
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New project"
        subtitle="A head office is added automatically and every HOD and member joins the project."
        width="max-w-2xl"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button
              className="btn-primary"
              disabled={busyKey === 'new'}
              onClick={() =>
                run(() => createProject(form), {
                  key: 'new',
                  onSuccess: (res) => {
                    setOpen(false);
                    setForm(emptyProject());
                    if (res.id) router.push(`/projects/${res.id}`);
                  },
                })
              }
            >
              {busyKey === 'new' && <Loader2 className="h-4 w-4 animate-spin" />} Create project
            </button>
          </>
        }
      >
        <ProjectFields form={form} setForm={setForm} isNew />
      </Modal>
    </>
  );
}

export function ProjectAdminActions({ project }) {
  const { run, busyKey } = useAction();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const initial = () => ({
    ...project,
    value: project.value || '',
    description: project.description || '',
    startDate: day(project.startDate),
    endDate: day(project.endDate),
  });
  const [form, setForm] = useState(initial);
  const [site, setSite] = useState({ name: '', city: '', state: '', kind: 'SITE' });

  return (
    <>
      <button className="btn-secondary" onClick={() => { setForm(initial()); setEditing(true); }}>
        <Pencil className="h-4 w-4" /> Edit project
      </button>
      <button className="btn-secondary" onClick={() => setAdding(true)}>
        <MapPinPlus className="h-4 w-4" /> Add site
      </button>

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title={`Edit ${project.code}`}
        width="max-w-2xl"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
            <button
              className="btn-primary"
              disabled={busyKey === 'edit'}
              onClick={() => run(() => updateProject(project.id, form), { key: 'edit', onSuccess: () => setEditing(false) })}
            >
              {busyKey === 'edit' && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
            </button>
          </>
        }
      >
        <ProjectFields form={form} setForm={setForm} />
      </Modal>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title={`Add site to ${project.code}`}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setAdding(false)}>Cancel</button>
            <button
              className="btn-primary"
              disabled={busyKey === 'site'}
              onClick={() =>
                run(() => addSite(project.id, site), {
                  key: 'site',
                  onSuccess: () => {
                    setAdding(false);
                    setSite({ name: '', city: '', state: '', kind: 'SITE' });
                  },
                })
              }
            >
              {busyKey === 'site' && <Loader2 className="h-4 w-4 animate-spin" />} Add site
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="s-name">Site name</label>
            <input id="s-name" className="input" autoFocus value={site.name} onChange={(e) => setSite({ ...site, name: e.target.value })} placeholder="e.g. Andheri Casting Yard" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="s-city">City</label>
              <input id="s-city" className="input" value={site.city} onChange={(e) => setSite({ ...site, city: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="s-state">State</label>
              <input id="s-state" className="input" value={site.state} onChange={(e) => setSite({ ...site, state: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="s-kind">Type</label>
            <select id="s-kind" className="input" value={site.kind} onChange={(e) => setSite({ ...site, kind: e.target.value })}>
              <option value="SITE">Site</option>
              <option value="HEAD_OFFICE">Head office</option>
            </select>
          </div>
        </div>
      </Modal>
    </>
  );
}
