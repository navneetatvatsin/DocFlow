'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Folder, FolderOpen, LayoutGrid, List, Search, X, Plus, SearchX, FileText, ClipboardList } from 'lucide-react';
import { DEPARTMENT_NAMES, DOC_TYPES, STATUS, deptMeta } from '@/lib/docflow/constants';
import { isOverdue } from '@/lib/docflow/workflow';
import DocList from './DocList';
import { EmptyState, PageHeader } from './ui';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'inflight', label: 'In transit' },
  { key: 'overdue', label: 'Overdue' },
  ...Object.entries(STATUS).map(([key, s]) => ({ key, label: s.label })),
];

export default function Repository({ docs, access, projects, initial, canCreate }) {
  const [q, setQ] = useState(initial.q);
  const [status, setStatus] = useState(initial.status);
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

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return docs.filter((d) => {
      if (sel.project && d.projectId !== sel.project) return false;
      if (sel.dept && d.department !== sel.dept) return false;
      if (sel.type && d.docType !== sel.type) return false;
      if (status === 'inflight' && !['PENDING', 'FORWARDED'].includes(d.status)) return false;
      if (status === 'overdue' && !isOverdue(d)) return false;
      if (STATUS[status] && d.status !== status) return false;
      if (term) {
        const hay = [d.title, d.docCode, d.projectName, d.projectCode, d.department, d.uploadedBy, d.meta?.item, d.siteName].join(' ').toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [docs, q, status, sel]);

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
        title="Documents"
        subtitle="Every drawing and requisition across projects, sites and departments."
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
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by title, code, item, uploader…" className="input py-1.5 pl-8" />
              {q && (
                <button onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-subtle hover:text-fg cursor-pointer" aria-label="Clear">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-auto py-1.5 pr-8" aria-label="Status">
              {STATUS_FILTERS.map((f) => (
                <option key={f.key} value={f.key}>{f.label}</option>
              ))}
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
            <div className="animate-fade-in" key={`${layout}-${sel.project}-${sel.dept}-${sel.type}-${status}`}>
              <DocList docs={filtered} layout={layout} access={access} />
            </div>
          ) : (
            <div className="card">
              <EmptyState
                icon={SearchX}
                title="No documents match"
                body="Try a different folder, status or search term."
                action={
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      setQ('');
                      setStatus('ALL');
                      setSel({ project: null, dept: null, type: null });
                    }}
                  >
                    Clear filters
                  </button>
                }
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
