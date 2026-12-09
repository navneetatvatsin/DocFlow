'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  GitBranch,
  Users,
  Grid3x3,
  KeyRound,
  Plug,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  Save,
  Loader2,
  RotateCcw,
  Check,
  X,
} from 'lucide-react';
import { DEPARTMENT_NAMES, DOC_TYPES, deptMeta } from '@/lib/docflow/constants';
import { createUser, resetDemoData, resolveAccessRequest, saveWorkflow, setPermission, updateUser } from '@/lib/docflow/actions';
import { Avatar, DeptTag, EmptyState, Modal, PageHeader, formatDate, timeAgo, useAction } from './ui';

const TABS = [
  ['workflows', GitBranch, 'Workflows'],
  ['users', Users, 'Users'],
  ['permissions', Grid3x3, 'Access matrix'],
  ['requests', KeyRound, 'Access requests'],
  ['integrations', Plug, 'Integrations'],
];

export default function AdminPanel({ workflows, users, permissions, requests, initialTab }) {
  const router = useRouter();
  const [tab, setTab] = useState(TABS.some((t) => t[0] === initialTab) ? initialTab : 'workflows');
  const { run, busyKey } = useAction();
  const [confirmReset, setConfirmReset] = useState(false);
  const pending = requests.filter((r) => r.status === 'PENDING').length;

  const go = (key) => {
    setTab(key);
    router.replace(`/admin?tab=${key}`, { scroll: false });
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Administration"
        subtitle="Approval routes, people, and who can see which department's documents."
        actions={
          <button className="btn-secondary" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="h-4 w-4" /> Reset demo data
          </button>
        }
      />
      <div className="mb-4 flex overflow-x-auto border-b border-line">
        {TABS.map(([key, Icon, label]) => (
          <button
            key={key}
            onClick={() => go(key)}
            className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] cursor-pointer ${
              tab === key ? 'border-brand font-medium text-fg' : 'border-transparent text-muted hover:text-fg'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
            {key === 'requests' && pending > 0 && <span className="chip tone-amber py-0 text-[10.5px]">{pending}</span>}
          </button>
        ))}
      </div>

      {tab === 'workflows' && (
        <div className="grid gap-4 xl:grid-cols-2">
          {workflows
            .slice()
            .sort((a, b) => a.docType.localeCompare(b.docType))
            .map((w) => <WorkflowBuilder key={w.id + w.updatedAt} workflow={w} />)}
        </div>
      )}
      {tab === 'users' && <UsersTab users={users} />}
      {tab === 'permissions' && <PermissionMatrix permissions={permissions} />}
      {tab === 'requests' && <Requests requests={requests} />}
      {tab === 'integrations' && <Integrations />}

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset demo data?"
        subtitle="Restores the 3 projects, 17 users and 36 sample documents. Changes made during the demo are discarded."
        footer={
          <>
            <button className="btn-secondary" onClick={() => setConfirmReset(false)}>Cancel</button>
            <button
              className="btn-danger"
              disabled={busyKey === 'reset'}
              onClick={() => run(() => resetDemoData(), { key: 'reset', onSuccess: () => setConfirmReset(false) })}
            >
              {busyKey === 'reset' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Reset
            </button>
          </>
        }
      >
        <p className="text-[13px] text-muted">This takes about 20 seconds.</p>
      </Modal>
    </div>
  );
}

// ── Workflow builder ──────────────────────────────────────────────────────

function WorkflowBuilder({ workflow }) {
  const { run, busyKey } = useAction();
  const initial = workflow.steps.map((s, i) => ({ ...s, key: s.id || String(i) }));
  const [steps, setSteps] = useState(initial);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const dirty = JSON.stringify(steps.map(strip)) !== JSON.stringify(initial.map(strip));

  const move = (from, to) => {
    if (to < 0 || to >= steps.length || from === to) return;
    setSteps((s) => {
      const next = [...s];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };
  const patch = (i, p) => setSteps((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const unused = DEPARTMENT_NAMES.filter((d) => !steps.some((s) => s.department === d));

  return (
    <section className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="section-title">{DOC_TYPES[workflow.docType]?.label}</h2>
          <p className="text-[12px] text-subtle">
            Last changed by {workflow.updatedBy || 'System'} · {formatDate(workflow.updatedAt, true)}
          </p>
        </div>
        <div className="flex gap-2">
          {dirty && (
            <button className="btn-ghost" onClick={() => setSteps(initial)}>Discard</button>
          )}
          <button
            className="btn-primary"
            disabled={!dirty || busyKey === 'save'}
            onClick={() => run(() => saveWorkflow(workflow.docType, steps.map(strip)), { key: 'save' })}
          >
            {busyKey === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
          </button>
        </div>
      </div>

      <ol className="mt-4 space-y-2">
        {steps.map((s, i) => (
          <li
            key={s.key}
            draggable
            onDragStart={(e) => {
              setDrag(i);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(i);
            }}
            onDragLeave={() => setOver((o) => (o === i ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              move(drag, i);
              setDrag(null);
              setOver(null);
            }}
            onDragEnd={() => {
              setDrag(null);
              setOver(null);
            }}
            className={`flex flex-wrap items-center gap-2 rounded-md border bg-surface px-2 py-2 sm:flex-nowrap ${
              over === i && drag !== i ? 'border-brand' : 'border-line'
            } ${drag === i ? 'opacity-50' : ''}`}
          >
            <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-subtle" aria-hidden />
            <span className="w-5 shrink-0 text-center font-mono text-[12px] text-subtle">{i + 1}</span>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: deptMeta(s.department).color }} />
            <select
              className="input min-w-0 flex-1 py-1.5"
              value={s.department}
              onChange={(e) => patch(i, { department: e.target.value })}
              aria-label="Department"
            >
              {[s.department, ...unused].map((d) => <option key={d}>{d}</option>)}
            </select>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={720}
                className="input w-[70px] py-1.5 text-right"
                value={s.slaHours}
                onChange={(e) => patch(i, { slaHours: Number(e.target.value) })}
                aria-label="SLA hours"
              />
              <span className="text-[12px] text-subtle">h SLA</span>
            </div>
            <div className="flex overflow-hidden rounded-md border border-line text-[12px]">
              {['APPROVAL', 'INFO'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => patch(i, { mode: m })}
                  className={`px-2 py-1 cursor-pointer ${s.mode === m ? 'bg-brand text-brand-fg' : 'text-muted hover:bg-surface-2'}`}
                >
                  {m === 'APPROVAL' ? 'Approval' : 'For info'}
                </button>
              ))}
            </div>
            <div className="flex">
              <button className="btn-ghost p-1.5" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button className="btn-ghost p-1.5" onClick={() => move(i, i + 1)} disabled={i === steps.length - 1} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
              <button className="btn-ghost p-1.5 hover:text-red" onClick={() => setSteps((x) => x.filter((_, j) => j !== i))} disabled={steps.length === 1} aria-label="Remove step"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </li>
        ))}
      </ol>
      {unused.length > 0 && (
        <button
          className="btn-ghost mt-2 text-[12.5px]"
          onClick={() => setSteps((s) => [...s, { key: `new-${Date.now()}`, department: unused[0], slaHours: 48, mode: 'APPROVAL' }])}
        >
          <Plus className="h-4 w-4" /> Add step
        </button>
      )}
      <p className="mt-3 border-t border-line pt-3 text-[12px] text-subtle">
        Drag steps to reorder. Changes apply to new documents only; documents already in flight keep the route they started with.
      </p>
    </section>
  );
}

const strip = ({ department, slaHours, mode }) => ({ department, slaHours: Number(slaHours), mode });

// ── Users ─────────────────────────────────────────────────────────────────

function UsersTab({ users }) {
  const { run, busyKey } = useAction();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', department: DEPARTMENT_NAMES[0], role: 'MEMBER', title: '' });
  const [q, setQ] = useState('');
  const shown = users.filter((u) => `${u.name} ${u.email} ${u.department}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-3">
        <input className="input max-w-xs py-1.5" placeholder="Search people" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add user</button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-[12px] text-subtle">
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Department</th>
              <th className="px-3 py-2 font-medium">Role</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Added</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((u) => (
              <tr key={u.id}>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={u.name} size={28} />
                    <div>
                      <p className="text-fg">{u.name}</p>
                      <p className="text-[11.5px] text-subtle">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2">
                  {u.role === 'ADMIN' ? <span className="text-subtle">All departments</span> : (
                    <select
                      className="input py-1 text-[12.5px]"
                      value={u.department}
                      disabled={busyKey === u.id}
                      onChange={(e) => run(() => updateUser(u.id, { role: u.role, department: e.target.value }), { key: u.id })}
                    >
                      {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
                    </select>
                  )}
                </td>
                <td className="px-3 py-2">
                  {u.role === 'ADMIN' ? <span className="chip tone-violet">Admin</span> : (
                    <select
                      className="input py-1 text-[12.5px]"
                      value={u.role}
                      disabled={busyKey === u.id}
                      onChange={(e) => run(() => updateUser(u.id, { role: e.target.value, department: u.department }), { key: u.id })}
                    >
                      <option value="HOD">HOD</option>
                      <option value="MEMBER">Member</option>
                    </select>
                  )}
                </td>
                <td className="px-3 py-2">
                  {u.role === 'ADMIN' ? <span className="chip tone-green">Active</span> : (
                    <button
                      className={`chip cursor-pointer ${u.active ? 'tone-green' : 'tone-grey'}`}
                      disabled={busyKey === u.id}
                      onClick={() => run(() => updateUser(u.id, { role: u.role, department: u.department, active: !u.active }), { key: u.id })}
                      title="Click to toggle"
                    >
                      {busyKey === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                      {u.active ? 'Active' : 'Deactivated'}
                    </button>
                  )}
                </td>
                <td className="px-3 py-2 text-[12px] text-subtle">{formatDate(u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line p-3 text-[12px] text-subtle">Each department has one HOD. Making someone HOD moves the previous HOD to Member.</p>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add user"
        subtitle="They can sign in straight away with the temporary password demo123."
        footer={
          <>
            <button className="btn-secondary" onClick={() => setAdding(false)}>Cancel</button>
            <button
              className="btn-primary"
              disabled={busyKey === 'add'}
              onClick={() =>
                run(() => createUser(form), {
                  key: 'add',
                  onSuccess: () => {
                    setAdding(false);
                    setForm({ name: '', email: '', department: DEPARTMENT_NAMES[0], role: 'MEMBER', title: '' });
                  },
                })
              }
            >
              {busyKey === 'add' && <Loader2 className="h-4 w-4 animate-spin" />} Add user
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="u-name">Full name</label>
            <input id="u-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="u-email">Email</label>
            <input id="u-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="u-dept">Department</label>
              <select id="u-dept" className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="u-role">Role</label>
              <select id="u-role" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="MEMBER">Member</option>
                <option value="HOD">HOD</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="u-title">Job title (optional)</label>
            <input id="u-title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
        </div>
      </Modal>
    </section>
  );
}

// ── Permission matrix ─────────────────────────────────────────────────────

const LEVELS = ['NONE', 'VIEW', 'EDIT'];
const LEVEL_STYLE = { NONE: 'tone-grey', VIEW: 'tone-blue', EDIT: 'tone-green' };
const LEVEL_LABEL = { NONE: 'None', VIEW: 'View', EDIT: 'Edit' };

function PermissionMatrix({ permissions }) {
  const { run, busyKey } = useAction();
  const [local, setLocal] = useState(() => Object.fromEntries(permissions.map((p) => [`${p.viewerDept}|${p.ownerDept}`, p.level])));
  useEffect(() => setLocal(Object.fromEntries(permissions.map((p) => [`${p.viewerDept}|${p.ownerDept}`, p.level]))), [permissions]);

  const cycle = (viewer, owner) => {
    const key = `${viewer}|${owner}`;
    const current = local[key] || 'NONE';
    const next = LEVELS[(LEVELS.indexOf(current) + 1) % LEVELS.length];
    setLocal((l) => ({ ...l, [key]: next }));
    run(() => setPermission(viewer, owner, next), { key, silent: false }).then((res) => {
      if (!res?.ok) setLocal((l) => ({ ...l, [key]: current }));
    });
  };

  return (
    <section className="card">
      <div className="border-b border-line p-3">
        <p className="text-[13px] text-fg">Rows are the department viewing; columns are the department that owns the document.</p>
        <p className="mt-0.5 text-[12px] text-subtle">
          Click a cell to cycle None → View → Edit. Departments on a document&apos;s route can always view it; the owning department can always edit.
        </p>
      </div>
      <div className="overflow-x-auto p-3">
        <table className="text-[12.5px]">
          <thead>
            <tr>
              <th className="p-1.5 text-left text-[11.5px] font-medium text-subtle">Viewer ↓ / Owner →</th>
              {DEPARTMENT_NAMES.map((d) => (
                <th key={d} className="p-1.5 text-center font-medium text-muted" title={d}>{deptMeta(d).code}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DEPARTMENT_NAMES.map((viewer) => (
              <tr key={viewer}>
                <th className="whitespace-nowrap p-1.5 pr-3 text-left font-normal"><DeptTag name={viewer} /></th>
                {DEPARTMENT_NAMES.map((owner) => {
                  if (viewer === owner) {
                    return <td key={owner} className="p-1.5 text-center"><span className="chip tone-violet w-14 justify-center">Own</span></td>;
                  }
                  const key = `${viewer}|${owner}`;
                  const level = local[key] || 'NONE';
                  return (
                    <td key={owner} className="p-1.5 text-center">
                      <button
                        onClick={() => cycle(viewer, owner)}
                        disabled={busyKey === key}
                        className={`chip w-14 justify-center cursor-pointer ${LEVEL_STYLE[level]}`}
                        aria-label={`${viewer} access to ${owner}: ${LEVEL_LABEL[level]}`}
                      >
                        {busyKey === key ? <Loader2 className="h-3 w-3 animate-spin" /> : LEVEL_LABEL[level]}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ── Access requests ───────────────────────────────────────────────────────

function Requests({ requests }) {
  const { run, busyKey } = useAction();
  if (!requests.length) {
    return <div className="card"><EmptyState icon={KeyRound} title="No access requests" body="When someone asks to view a restricted document, it shows up here." /></div>;
  }
  return (
    <section className="card divide-y divide-line">
      {requests.map((r) => (
        <div key={r.id} className="flex flex-wrap items-start gap-3 p-3">
          <Avatar name={r.requester} size={30} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-fg">
              <strong className="font-medium">{r.requester}</strong> <span className="text-muted">({r.requesterDept})</span> asked to view{' '}
              <Link href={`/documents/${r.documentId}`} className="text-brand hover:underline">{r.docCode}</Link>{' '}
              <span className="text-muted">owned by {r.docDept}</span>
            </p>
            <p className="text-[12px] text-subtle">{r.docTitle} · {timeAgo(r.createdAt)}</p>
            {r.reason && <p className="mt-1 rounded bg-surface-2 px-2 py-1 text-[12.5px] text-muted">“{r.reason}”</p>}
          </div>
          {r.status === 'PENDING' ? (
            <div className="flex gap-2">
              <button className="btn-secondary" disabled={!!busyKey} onClick={() => run(() => resolveAccessRequest(r.id, false), { key: `d-${r.id}` })}>
                {busyKey === `d-${r.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} Decline
              </button>
              <button className="btn-success" disabled={!!busyKey} onClick={() => run(() => resolveAccessRequest(r.id, true), { key: `a-${r.id}` })}>
                {busyKey === `a-${r.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Grant view access
              </button>
            </div>
          ) : (
            <span className={`chip ${r.status === 'APPROVED' ? 'tone-green' : 'tone-grey'}`}>{r.status === 'APPROVED' ? 'Granted' : 'Declined'}</span>
          )}
        </div>
      ))}
    </section>
  );
}

// ── Integrations ──────────────────────────────────────────────────────────

function Integrations() {
  const [asked, setAsked] = useState(false);
  const items = [
    { name: 'Microsoft Dynamics 365', body: 'Sync projects, vendors and purchase orders. Approved material requisitions create purchase requisitions automatically.', soon: true },
    { name: 'Email (SMTP / Microsoft 365)', body: 'Hand-off, return and overdue alerts by email.', on: true },
    { name: 'WhatsApp Business', body: 'Short alerts to HODs on the move, with a link to the document.', on: true },
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {items.map((it) => (
        <section key={it.name} className="card flex flex-col p-4">
          <div className="flex items-center justify-between">
            <h2 className="section-title">{it.name}</h2>
            {it.soon ? <span className="chip tone-amber">Coming soon</span> : <span className="chip tone-green">Connected</span>}
          </div>
          <p className="mt-2 flex-1 text-[12.5px] text-muted">{it.body}</p>
          {it.soon ? (
            <button className="btn-secondary mt-4" disabled={asked} onClick={() => setAsked(true)}>
              <Plug className="h-4 w-4" /> {asked ? 'We will contact you to set this up' : 'Connect'}
            </button>
          ) : (
            <button className="btn-ghost mt-4" disabled>Configured</button>
          )}
        </section>
      ))}
    </div>
  );
}
