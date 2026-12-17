'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Folder, FolderOpen, LayoutGrid, List, Search, X, Plus, SearchX, FileText, ClipboardList, Loader2, Trash2 } from 'lucide-react';
import { DEPARTMENT_NAMES, DOC_TYPES, STATUS, STATUS_KEYS, FILE_KINDS, TRASH_DAYS, canManageTrash, deptMeta, fileKind } from '@/lib/docflow/constants';
import { deleteDocument } from '@/lib/docflow/actions';
import { isOverdue } from '@/lib/docflow/workflow';
import DocList from './DocList';
import { EmptyState, Modal, PageHeader, useAction } from './ui';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  ...STATUS_KEYS.map((key) => ({ key, label: STATUS[key].label, tone: STATUS[key].tone })),
  { key: 'overdue', label: 'Overdue', tone: 'red' },
];
const KIND_FILTERS = [['ALL', 'All files'], ...Object.entries(FILE_KINDS).map(([k, v]) => [k, v.label]), ['OTHER', 'Other']];

function Chip({ active, onClick, children, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] transition-colors cursor-pointer ${
        active ? 'border-brand bg-brand text-brand-fg' : 'border-line-strong bg-surface text-muted hover:border-brand hover:text-fg'
      }`}
    >
      {children}
      {count != null && <span className={`num text-[11px] ${active ? 'opacity-80' : 'text-subtle'}`}>{count}</span>}
    </button>
  );
}

const STATUS_ORDER = { RETURNED: 0, PENDING: 1, FORWARDED: 1, DRAFT: 2, FINALISED: 3 };
const KIND_ORDER = Object.keys(FILE_KINDS).concat('OTHER');
const SORTERS = {
  new: (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
  old: (a, b) => new Date(a.updatedAt) - new Date(b.updatedAt),
  name: (a, b) => a.title.localeCompare(b.title),
  type: (a, b) => KIND_ORDER.indexOf(fileKind(a.fileName)) - KIND_ORDER.indexOf(fileKind(b.fileName)) || a.title.localeCompare(b.title),
  status: (a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) || new Date(b.updatedAt) - new Date(a.updatedAt),
  size: (a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0),
};

export default function Repository({ docs: allDocs, access, projects, initial, canCreate, mineId = null, hodDept = null, viewer = null }) {
  const { run, busyKey } = useAction();
  const [toDelete, setToDelete] = useState(null);
  // HODs (and Admin) can delete documents sent to or owned by their department, at any status.
  const canDelete = (d) => !!viewer && (viewer.role === 'HOD' || viewer.role === 'ADMIN') && canManageTrash(viewer, d);
  // "My documents": what this person uploaded and, for a HOD, everything sent to their department.
  const [scope, setScope] = useState('all');
  const uploadedByMe = (d) => d.uploadedById === mineId;
  const sentToMe = (d) => !!hodDept && d.route?.[0]?.department === hodDept;
  const docs = useMemo(() => {
    if (!mineId) return allDocs;
    if (scope === 'uploaded') return allDocs.filter(uploadedByMe);
    if (scope === 'received') return allDocs.filter(sentToMe);
    return allDocs.filter((d) => uploadedByMe(d) || sentToMe(d));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDocs, mineId, hodDept, scope]);
  const [q, setQ] = useState(initial.q);
  const [status, setStatus] = useState(STATUS_FILTERS.some((f) => f.key === initial.status) ? initial.status : 'ALL');
  const [kind, setKind] = useState('ALL');
  const [sentTo, setSentTo] = useState('ALL');
  const [sort, setSort] = useState('new');
  const [sel, setSel] = useState({ project: initial.project, dept: null, type: null });
  const [open, setOpen] = useState(() => new Set(initial.project ? [initial.project] : projects.map((p) => p.id)));
  const [layout, setLayout] = useState('list');
  const [treeOpen, setTreeOpen] = useState(false);

  useEffect(() => setQ(initial.q), [initial.q]);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('df.layout');
      if (saved) setLayout(saved);
    } catch {}
  }, []);
  const changeLayout = (l) => {
    setLayout(l);
    try {
      localStorage.setItem('df.layout', l);
    } catch {}
  };

  // Folder tree: Project → Department → Document type (only folders that hold documents).
  const tree = useMemo(
    () =>
      projects.map((p) => {
        const pd = docs.filter((d) => d.projectId === p.id);
        return {
          ...p,
          count: pd.length,
          depts: DEPARTMENT_NAMES.map((dept) => {
            const dd = pd.filter((d) => d.department === dept);
            return {
              name: dept,
              count: dd.length,
              types: Object.keys(DOC_TYPES)
                .map((t) => ({ key: t, count: dd.filter((d) => d.docType === t).length }))
                .filter((t) => t.count),
            };
          }).filter((d) => d.count),
        };
      }),
    [docs, projects]
  );

  // Each filter is applied separately so the chip counts reflect the other filters.
  const term = q.trim().toLowerCase();
  const matchBase = (d) => {
    if (sel.project && d.projectId !== sel.project) return false;
    if (sel.dept && d.department !== sel.dept) return false;
    if (sel.type && d.docType !== sel.type) return false;
    if (sentTo !== 'ALL' && d.route?.[0]?.department !== sentTo) return false;
    if (term) {
      const words = term.split(/\s+/);
      const hay = [d.title, d.docCode, d.fileName, d.projectName, d.projectCode, d.department, d.uploadedBy, d.meta?.item, d.siteName, d.route?.[0]?.department, STATUS[d.status]?.label, FILE_KINDS[fileKind(d.fileName)]?.label]
        .join(' ')
        .toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  };
  const matchStatus = (d) => (status === 'ALL' ? true : status === 'overdue' ? isOverdue(d) : d.status === status || (status === 'PENDING' && d.status === 'FORWARDED'));
  const matchKind = (d) => kind === 'ALL' || fileKind(d.fileName) === kind;
  const base = docs.filter(matchBase);
  const statusCount = (key) => base.filter(matchKind).filter((d) => (key === 'ALL' ? true : key === 'overdue' ? isOverdue(d) : d.status === key || (key === 'PENDING' && d.status === 'FORWARDED'))).length;
  const kindCount = (key) => base.filter(matchStatus).filter((d) => key === 'ALL' || fileKind(d.fileName) === key).length;
  const filtered = base
    .filter(matchStatus)
    .filter(matchKind)
    .sort(SORTERS[sort] || SORTERS.new);
  const activeFilters = (status !== 'ALL') + (kind !== 'ALL') + (sentTo !== 'ALL') + !!term + !!sel.project;
  const clearAll = () => {
    setQ('');
    setStatus('ALL');
    setKind('ALL');
    setSentTo('ALL');
    setSel({ project: null, dept: null, type: null });
  };

  const crumb = [
    sel.project && projects.find((p) => p.id === sel.project)?.name,
    sel.dept,
    sel.type && DOC_TYPES[sel.type].label,
  ].filter(Boolean);

  const toggle = (id) =>
    setOpen((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const treeEl = (
    <nav className="text-[13px]">
      <button
        onClick={() => setSel({ project: null, dept: null, type: null })}
        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left cursor-pointer ${!sel.project ? 'bg-brand-soft font-medium text-brand' : 'text-fg hover:bg-surface-2'}`}
      >
        <FolderOpen className="h-4 w-4" /> All documents
        <span className="num ml-auto text-[11.5px] text-subtle">{docs.length}</span>
      </button>
      {tree.map((p) => (
        <div key={p.id} className="mt-0.5">
          <div className="flex items-center">
            <button onClick={() => toggle(p.id)} className="rounded p-1 text-subtle hover:text-fg cursor-pointer" aria-label={open.has(p.id) ? 'Collapse' : 'Expand'}>
              <ChevronRight className={`h-3.5 w-3.5 transition-transform ${open.has(p.id) ? 'rotate-90' : ''}`} />
            </button>
            <button
              onClick={() => {
                setSel({ project: p.id, dept: null, type: null });
                setOpen((s) => new Set(s).add(p.id));
              }}
              className={`flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1.5 text-left cursor-pointer ${
                sel.project === p.id && !sel.dept ? 'bg-brand-soft font-medium text-brand' : 'text-fg hover:bg-surface-2'
              }`}
            >
              <Folder className="h-4 w-4 shrink-0" />
              <span className="truncate">{p.name}</span>
              <span className="num ml-auto text-[11.5px] text-subtle">{p.count}</span>
            </button>
          </div>
          {open.has(p.id) && (
            <div className="ml-5 border-l border-line pl-2">
              {p.depts.map((d) => (
                <div key={d.name}>
                  <button
                    onClick={() => setSel({ project: p.id, dept: d.name, type: null })}
                    className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left cursor-pointer ${
                      sel.project === p.id && sel.dept === d.name && !sel.type ? 'bg-brand-soft font-medium text-brand' : 'text-muted hover:bg-surface-2 hover:text-fg'
                    }`}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: deptMeta(d.name).color }} />
                    <span className="truncate">{d.name}</span>
                    <span className="num ml-auto text-[11.5px] text-subtle">{d.count}</span>
                  </button>
                  {sel.project === p.id && sel.dept === d.name && (
                    <div className="ml-4">
                      {d.types.map((t) => {
                        const Icon = t.key === 'MATERIAL_REQUISITION' ? ClipboardList : FileText;
                        return (
                          <button
                            key={t.key}
                            onClick={() => setSel({ project: p.id, dept: d.name, type: t.key })}
                            className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[12.5px] cursor-pointer ${
                              sel.type === t.key ? 'font-medium text-brand' : 'text-muted hover:text-fg'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {DOC_TYPES[t.key].label}
                            <span className="num ml-auto text-[11.5px] text-subtle">{t.count}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <PageHeader
        title={mineId ? 'My documents' : 'Documents'}
        subtitle={
          mineId
            ? hodDept
              ? `Documents you uploaded and every document sent to ${hodDept} – pending, approved and rejected.`
              : 'Everything you have uploaded, with its approval status. You are notified the moment a HOD approves or rejects one.'
            : 'Find any file by name, type, status, department or project.'
        }
        actions={
          canCreate && (
            <Link href="/documents/new" className="btn-primary">
              <Plus className="h-4 w-4" /> New document
            </Link>
          )
        }
      />
      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="card sticky top-0 p-2.5">{treeEl}</div>
        </aside>

        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button onClick={() => setTreeOpen((v) => !v)} className="btn-secondary lg:hidden">
              <Folder className="h-4 w-4" /> Folders
            </button>
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search file name, title, code, person, department…" className="input py-1.5 pl-8" autoFocus={!!initial.q} />
              {q && (
                <button onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-subtle hover:text-fg cursor-pointer" aria-label="Clear">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {mineId && hodDept && (
              <select value={scope} onChange={(e) => setScope(e.target.value)} className="input w-auto py-1.5 pr-8" aria-label="Show">
                <option value="all">Show: all mine</option>
                <option value="received">Show: sent to me for approval</option>
                <option value="uploaded">Show: uploaded by me</option>
              </select>
            )}
            <select value={sentTo} onChange={(e) => setSentTo(e.target.value)} className="input w-auto py-1.5 pr-8" aria-label="Sent to">
              <option value="ALL">Sent to: any department</option>
              {DEPARTMENT_NAMES.map((d) => (
                <option key={d} value={d}>Sent to: {d}</option>
              ))}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="input w-auto py-1.5 pr-8" aria-label="Sort">
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
              <option value="name">Name A–Z</option>
              <option value="type">File type (PDF, Excel, Image…)</option>
              <option value="status">Status (rejected first)</option>
              <option value="size">Largest first</option>
            </select>
            <div className="inline-flex rounded-md border border-line-strong bg-surface p-0.5">
              {[['list', List], ['grid', LayoutGrid]].map(([key, Icon]) => (
                <button
                  key={key}
                  onClick={() => changeLayout(key)}
                  aria-label={`${key} view`}
                  className={`rounded p-1.5 cursor-pointer ${layout === key ? 'bg-brand-soft text-brand' : 'text-subtle hover:text-fg'}`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
            {STATUS_FILTERS.map((f) => (
              <Chip key={f.key} active={status === f.key} onClick={() => setStatus(f.key)} count={statusCount(f.key)}>
                {f.tone && <span className={`h-1.5 w-1.5 rounded-full dot-${f.tone}`} />}
                {f.label}
              </Chip>
            ))}
          </div>
          <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
            {KIND_FILTERS.map(([k, label]) => {
              const n = kindCount(k);
              if (k !== 'ALL' && n === 0 && kind !== k) return null;
              return (
                <Chip key={k} active={kind === k} onClick={() => setKind(k)} count={n}>
                  {label}
                </Chip>
              );
            })}
            {activeFilters > 0 && (
              <button onClick={clearAll} className="ml-1 shrink-0 text-[12.5px] text-brand hover:underline cursor-pointer">
                Clear all filters
              </button>
            )}
          </div>

          {treeOpen && <div className="card mb-3 p-2.5 lg:hidden">{treeEl}</div>}

          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted">
            <span className="flex flex-wrap items-center gap-1">
              <span>All documents</span>
              {crumb.map((c) => (
                <span key={c} className="flex items-center gap-1">
                  <ChevronRight className="h-3 w-3 text-subtle" /> <span className="text-fg">{c}</span>
                </span>
              ))}
            </span>
            <span className="num">{filtered.length} of {docs.length}</span>
          </div>

          {filtered.length ? (
            <div className="animate-fade-in" key={`${layout}-${sel.project}-${sel.dept}-${sel.type}-${status}-${kind}-${sentTo}`}>
              <DocList docs={filtered} layout={layout} access={access} canDelete={canDelete} onDelete={setToDelete} />
            </div>
          ) : (
            <div className="card">
              <EmptyState
                icon={SearchX}
                title="No documents match"
                body="Try a different folder, file type, status or search term."
                action={
                  <button className="btn-secondary" onClick={clearAll}>
                    Clear filters
                  </button>
                }
              />
            </div>
          )}
        </div>
      </div>
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={toDelete ? `Delete ${toDelete.docCode}?` : ''}
        subtitle={toDelete ? `“${toDelete.title}” moves to Recently deleted, where it can be restored for ${TRASH_DAYS} days. ${toDelete.uploadedBy} will be notified.` : ''}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setToDelete(null)}>Cancel</button>
            <button
              className="btn-danger"
              disabled={busyKey === 'del'}
              onClick={() => run(() => deleteDocument(toDelete.id), { key: 'del', onSuccess: () => setToDelete(null) })}
            >
              {busyKey === 'del' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete
            </button>
          </>
        }
      />
    </>
  );
}
