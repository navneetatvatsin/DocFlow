'use client';

import React, { useState } from 'react';
import { STATUS, STATUS_KEYS, deptMeta } from '@/lib/docflow/constants';

const TONE_VAR = { grey: '--t-grey', amber: '--t-amber', green: '--t-green', blue: '--t-blue', red: '--t-red' };
const statusColor = (key) => `rgb(var(${TONE_VAR[STATUS[key].tone]}))`;

export function StatusLegend({ counts }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-muted">
      {STATUS_KEYS.map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: statusColor(k) }} />
          {STATUS[k].label}
          {counts && <span className="num text-subtle">{counts[k] || 0}</span>}
        </span>
      ))}
    </div>
  );
}

/** Horizontal stacked bars: one row per department, segments by status. */
export function DeptStatusBars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  const [hover, setHover] = useState(null);
  return (
    <div className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.department} className="grid grid-cols-[minmax(0,150px)_1fr_28px] items-center gap-3">
          <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-muted">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: deptMeta(r.department).color }} />
            <span className="truncate">{r.department}</span>
          </span>
          <div className="flex h-5 overflow-hidden rounded bg-surface-2" style={{ width: `${(r.total / max) * 100}%`, minWidth: r.total ? 6 : 0 }}>
            {STATUS_KEYS.map((k) =>
              r.counts[k] ? (
                <span
                  key={k}
                  onMouseEnter={() => setHover(`${r.department}:${k}`)}
                  onMouseLeave={() => setHover(null)}
                  className="relative h-full transition-opacity"
                  style={{ width: `${(r.counts[k] / r.total) * 100}%`, background: statusColor(k), opacity: hover && hover !== `${r.department}:${k}` ? 0.55 : 1 }}
                  title={`${r.department} · ${STATUS[k].label}: ${r.counts[k]}`}
                />
              ) : null
            )}
          </div>
          <span className="num text-right text-[12.5px] font-medium text-fg">{r.total}</span>
        </div>
      ))}
    </div>
  );
}

/** Donut of status counts. */
export function StatusDonut({ counts }) {
  const total = STATUS_KEYS.reduce((a, k) => a + (counts[k] || 0), 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 140 140" className="h-32 w-32 shrink-0 -rotate-90" role="img" aria-label="Documents by status">
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgb(var(--line))" strokeWidth="16" />
        {STATUS_KEYS.map((k) => {
          const v = counts[k] || 0;
          if (!v) return null;
          const len = (v / total) * c;
          const el = (
            <circle
              key={k}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={statusColor(k)}
              strokeWidth="16"
              strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
              strokeDashoffset={-offset}
            >
              <title>{`${STATUS[k].label}: ${v}`}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
        <text x="70" y="70" textAnchor="middle" dominantBaseline="central" className="fill-fg text-[22px] font-semibold" transform="rotate(90 70 70)">
          {total}
        </text>
      </svg>
      <ul className="space-y-1.5 text-[12.5px]">
        {STATUS_KEYS.map((k) => (
          <li key={k} className="flex items-center gap-2 text-muted">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: statusColor(k) }} />
            <span className="w-20">{STATUS[k].label}</span>
            <span className="num font-medium text-fg">{counts[k] || 0}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
