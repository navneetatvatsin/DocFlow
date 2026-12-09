'use client';

import React from 'react';
import { Check, X, Clock, Upload, Send } from 'lucide-react';
import { deptMeta } from '@/lib/docflow/constants';
import { formatDuration, hoursBetween, isOverdue } from '@/lib/docflow/workflow';
import { formatDate } from './ui';

/**
 * Three steps: uploaded → sent to the chosen department's HOD → approved or rejected.
 * Only the HOD of the department it was sent to can decide.
 */
export default function WorkflowTracker({ doc, hods = {} }) {
  const step = doc.route?.[0];
  const dept = step?.department;
  const hodName = step?.actor || (dept && hods[dept]?.name);
  const overdue = isOverdue(doc);
  const sent = doc.status !== 'DRAFT';

  const nodes = [
    {
      icon: Upload,
      state: 'done',
      title: 'Uploaded',
      lines: [`${doc.uploadedBy || '—'} · ${doc.department}`, formatDate(doc.createdAt, true)],
    },
    {
      icon: Send,
      state: sent ? 'done' : 'todo',
      title: dept ? `Sent to ${dept} HOD` : 'Send to a department HOD',
      dept,
      lines: sent ? [hods[dept]?.name || hodName, formatDate(step?.enteredAt, true)] : [dept ? `${hods[dept]?.name || 'HOD'} · not sent yet` : 'Not sent yet'],
    },
    doc.status === 'FINALISED'
      ? { icon: Check, state: 'done', title: 'Approved', lines: [`by ${hodName}`, formatDate(step?.at || doc.finalisedAt, true)] }
      : doc.status === 'RETURNED'
        ? { icon: X, state: 'rejected', title: 'Rejected', lines: [`by ${hodName}`, formatDate(step?.at, true)] }
        : sent
          ? {
              icon: Clock,
              state: overdue ? 'overdue' : 'current',
              title: 'Waiting for decision',
              lines: [`${hods[dept]?.name || 'HOD'} (${dept} HOD)`, doc.heldSince ? `for ${formatDuration(hoursBetween(doc.heldSince, Date.now()))}${overdue ? ' · overdue' : ''}` : ''],
            }
          : { icon: Check, state: 'todo', title: 'Approve or reject', lines: ['By the HOD it is sent to'] },
  ];

  const nodeCls = {
    done: 'bg-[rgb(var(--t-green))] text-white border-transparent',
    current: 'bg-brand text-brand-fg border-transparent ring-4 ring-brand/20',
    overdue: 'bg-surface text-red border-[rgb(var(--t-red))] ring-4 ring-[rgb(var(--t-red)/0.15)]',
    rejected: 'bg-[rgb(var(--t-red))] text-white border-transparent',
    todo: 'bg-surface text-subtle border-line-strong',
  };

  return (
    <ol className="grid gap-4 sm:grid-cols-3 sm:gap-0">
      {nodes.map((n, i) => {
        const Icon = n.icon;
        const last = i === nodes.length - 1;
        return (
          <li key={i} className="flex gap-3 sm:block">
            <div className="flex items-center sm:mb-2">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${nodeCls[n.state]}`}>
                <Icon className="h-4 w-4" strokeWidth={2.5} />
              </span>
              {!last && <span className={`mx-2 hidden h-0.5 flex-1 rounded sm:block ${n.state === 'done' && nodes[i + 1].state !== 'todo' ? 'bg-[rgb(var(--t-green))]' : 'bg-line-strong'}`} />}
            </div>
            <div className="min-w-0 sm:pr-4">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-fg">
                {n.dept && <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: deptMeta(n.dept).color }} />}
                {n.title}
              </p>
              {n.lines.filter(Boolean).map((l, k) => (
                <p key={k} className={`text-[12px] ${n.state === 'overdue' || n.state === 'rejected' ? 'text-red' : 'text-muted'}`}>{l}</p>
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Small inline marker for tables: which department HOD it sits with. */
export function RouteDots({ doc }) {
  const s = doc.route?.[0];
  const cls =
    doc.status === 'FINALISED' ? 'dot-green' : doc.status === 'RETURNED' ? 'dot-red' : doc.status === 'DRAFT' ? 'bg-line-strong' : isOverdue(doc) ? 'dot-red' : 'dot-amber';
  return <span className={`inline-block h-1.5 w-4 rounded-full ${cls}`} title={s ? `${s.department} HOD` : 'Not sent'} />;
}
