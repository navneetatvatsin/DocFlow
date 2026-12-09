'use client';

import React from 'react';
import Link from 'next/link';
import { Lock, FileText, ClipboardList } from 'lucide-react';
import { currentHolder, formatDuration, hoursBetween, isOverdue } from '@/lib/docflow/workflow';
import { DeptTag, OverdueTag, StatusBadge, TypeTag, timeAgo } from './ui';
import { RouteDots } from './WorkflowTracker';

function Holder({ doc }) {
  const dept = currentHolder(doc);
  if (!dept) {
    if (doc.status === 'RETURNED') return <span className="text-[12.5px] text-muted">With {doc.uploadedBy}</span>;
    if (doc.status === 'DRAFT') return <span className="text-[12.5px] text-subtle">Not sent</span>;
    return <span className="text-[12.5px] text-subtle">Complete</span>;
  }
  return (
    <span className="flex flex-col">
      <DeptTag name={dept} />
      {doc.heldSince && <span className="text-[11.5px] text-subtle">for {formatDuration(hoursBetween(doc.heldSince, Date.now()))}</span>}
    </span>
  );
}

function DocIcon({ type }) {
  const Icon = type === 'MATERIAL_REQUISITION' ? ClipboardList : FileText;
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2">
      <Icon className="h-4 w-4 text-muted" />
    </span>
  );
}

export default function DocList({ docs, layout = 'list', access = {} }) {
  if (layout === 'grid') {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {docs.map((d) => (
          <Link key={d.id} href={`/documents/${d.id}`} className="card flex flex-col p-4 transition-colors hover:border-brand/40">
            <div className="flex items-start justify-between gap-2">
              <DocIcon type={d.docType} />
              <span className="flex items-center gap-1.5">
                {isOverdue(d) && <OverdueTag />}
                <StatusBadge status={d.status} />
              </span>
            </div>
            <p className="mt-3 line-clamp-2 text-[13.5px] font-medium text-fg">{d.title}</p>
            <p className="mt-1 flex items-center gap-2 font-mono text-[11.5px] text-subtle">
              {d.docCode} <TypeTag type={d.docType} />
              {access[d.id] === 'NONE' && <Lock className="h-3 w-3" />}
            </p>
            <p className="mt-2 truncate text-[12.5px] text-muted">{d.projectName}</p>
            <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-[12px]">
              <Holder doc={d} />
              <RouteDots doc={d} />
            </div>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      {/* Desktop table */}
      <table className="hidden w-full text-left md:table">
        <thead>
          <tr className="border-b border-line bg-surface-2 text-[12px] text-subtle">
            <th className="py-2.5 pl-4 pr-3 font-medium">Document</th>
            <th className="px-3 py-2.5 font-medium">Project</th>
            <th className="px-3 py-2.5 font-medium">Status</th>
            <th className="px-3 py-2.5 font-medium">Currently with</th>
            <th className="px-3 py-2.5 font-medium">Progress</th>
            <th className="py-2.5 pl-3 pr-4 text-right font-medium">Updated</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line text-[13px]">
          {docs.map((d) => (
            <tr key={d.id} className="group hover:bg-surface-2">
              <td className="py-2.5 pl-4 pr-3">
                <Link href={`/documents/${d.id}`} className="flex items-center gap-3">
                  <DocIcon type={d.docType} />
                  <span className="min-w-0">
                    <span className="block max-w-[380px] truncate font-medium text-fg group-hover:text-brand">{d.title}</span>
                    <span className="flex items-center gap-2 font-mono text-[11.5px] text-subtle">
                      {d.docCode}
                      <TypeTag type={d.docType} />
                      {access[d.id] === 'NONE' && <Lock className="h-3 w-3" title="Restricted" />}
                    </span>
                  </span>
                </Link>
              </td>
              <td className="px-3 py-2.5">
                <span className="block max-w-[200px] truncate text-muted">{d.projectName}</span>
                <span className="block text-[11.5px] text-subtle"><DeptTag name={d.department} short /></span>
              </td>
              <td className="px-3 py-2.5">
                <span className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={d.status} />
                  {isOverdue(d) && <OverdueTag />}
                </span>
              </td>
              <td className="px-3 py-2.5"><Holder doc={d} /></td>
              <td className="px-3 py-2.5"><RouteDots doc={d} /></td>
              <td className="num py-2.5 pl-3 pr-4 text-right text-[12.5px] text-muted">{timeAgo(d.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile cards */}
      <ul className="divide-y divide-line md:hidden">
        {docs.map((d) => (
          <li key={d.id}>
            <Link href={`/documents/${d.id}`} className="flex gap-3 px-3.5 py-3 active:bg-surface-2">
              <DocIcon type={d.docType} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[13.5px] font-medium text-fg">{d.title}</span>
                <span className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-subtle">
                  {d.docCode} · {d.projectCode}
                  {access[d.id] === 'NONE' && <Lock className="h-3 w-3" />}
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={d.status} />
                  {isOverdue(d) && <OverdueTag />}
                  {currentHolder(d) && <DeptTag name={currentHolder(d)} />}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
