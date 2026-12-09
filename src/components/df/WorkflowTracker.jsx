'use client';

import React from 'react';
import { Check, X, Info, Clock } from 'lucide-react';
import { deptMeta } from '@/lib/docflow/constants';
import { formatDuration, hoursBetween, isOverdue } from '@/lib/docflow/workflow';
import { formatDate } from './ui';

/**
 * Horizontal stepper: one node per department in the chain.
 * Done steps are ticked, the current step is highlighted with who holds it and since when.
 */
export default function WorkflowTracker({ doc, hods = {}, compact = false }) {
  const route = doc.route || [];
  const overdue = isOverdue(doc);
  return (
    <div className="overflow-x-auto pb-1">
      <ol className="flex min-w-max items-start">
        {route.map((step, i) => {
          const last = i === route.length - 1;
          const state = step.state === 'current' && doc.status === 'DRAFT' ? 'upcoming' : step.state;
          const hodName = step.actor || hods[step.department]?.name;
          const nodeCls = {
            done: 'bg-[rgb(var(--t-green))] text-white border-transparent',
            current: overdue
              ? 'bg-surface text-red border-[rgb(var(--t-red))] ring-4 ring-[rgb(var(--t-red)/0.15)]'
              : 'bg-brand text-brand-fg border-transparent ring-4 ring-brand/20',
            returned: 'bg-[rgb(var(--t-red))] text-white border-transparent',
            notified: 'bg-surface text-muted border-dashed border-line-strong',
            upcoming: 'bg-surface text-subtle border-line-strong',
          }[state] || 'bg-surface text-subtle border-line-strong';
          const lineDone = ['done', 'notified'].includes(state);
          return (
            <li key={`${step.department}-${i}`} className={`flex items-start ${compact ? 'w-[132px]' : 'w-[172px]'}`}>
              <div className="flex w-full flex-col">
                <div className="flex items-center">
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[12px] font-semibold ${nodeCls}`}>
                    {state === 'done' ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    ) : state === 'returned' ? (
                      <X className="h-3.5 w-3.5" strokeWidth={3} />
                    ) : state === 'notified' ? (
                      <Info className="h-3.5 w-3.5" />
                    ) : (
                      i + 1
                    )}
                  </span>
                  {!last && <span className={`mx-1.5 h-0.5 flex-1 rounded ${lineDone ? 'bg-[rgb(var(--t-green))]' : 'bg-line-strong'}`} />}
                </div>
                <div className="mt-2 pr-3">
                  <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-fg">
                    <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: deptMeta(step.department).color }} />
                    <span className="truncate">{step.department}</span>
                  </p>
                  {!compact && (
                    <p className="mt-0.5 text-[11.5px] text-subtle">
                      {step.mode === 'INFO' ? 'For information' : `Approval · SLA ${step.slaHours}h`}
                      {step.adhoc && ' · forwarded'}
                    </p>
                  )}
                  {state === 'done' && (
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {hodName} · {formatDate(step.at, true)}
                    </p>
                  )}
                  {state === 'returned' && <p className="mt-0.5 text-[11.5px] text-red">Returned by {hodName}</p>}
                  {state === 'notified' && !compact && <p className="mt-0.5 text-[11.5px] text-muted">Copied {formatDate(step.at)}</p>}
                  {state === 'current' && (
                    <div className={`mt-1 rounded-md px-2 py-1 text-[11.5px] ${overdue ? 'tone-red' : 'tone-blue'}`}>
                      <p className="font-medium">With {hods[step.department]?.name || 'HOD'}</p>
                      <p className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {doc.heldSince ? `since ${formatDuration(hoursBetween(doc.heldSince, Date.now()))}` : 'awaiting'}
                        {overdue && ' · overdue'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Small inline version for tables: dots for each step. */
export function RouteDots({ doc }) {
  return (
    <span className="inline-flex items-center gap-1" title={(doc.route || []).map((s) => s.department).join(' → ')}>
      {(doc.route || []).map((s, i) => {
        const cls =
          s.state === 'done' || s.state === 'notified'
            ? 'dot-green'
            : s.state === 'returned'
              ? 'dot-red'
              : s.state === 'current' && doc.status !== 'DRAFT'
                ? isOverdue(doc)
                  ? 'dot-red'
                  : 'dot-blue'
                : 'bg-line-strong';
        return <span key={i} className={`h-1.5 w-4 rounded-full ${cls}`} />;
      })}
    </span>
  );
}
