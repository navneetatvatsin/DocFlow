// Presentational pieces with no hooks: safe to render from server and client components.
import React from 'react';
import { Inbox } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { STATUS, deptMeta, DOC_TYPES } from '@/lib/docflow/constants';

// ── Formatting ───────────────────────────────────────────────────────────

export function timeAgo(iso) {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return formatDate(iso);
}

export function formatDate(iso, withTime = false) {
  if (!iso) return '—';
  const d = new Date(iso);
  // Fixed time zone so the server (UTC) and the browser render the same text.
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: withTime ? undefined : 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: true } : {}),
  });
}

export function formatBytes(bytes) {
  if (!bytes) return '—';
  const k = 1024;
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${(bytes / k ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
}

// ── Brand ────────────────────────────────────────────────────────────────

export function Logo({ size = 32, withText = true, subtitle = true }) {
  return (
    <span className="flex items-center gap-2.5">
      {BRAND.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={BRAND.logoUrl} alt="" width={size} height={size} className="rounded-md" />
      ) : (
        <span
          className="flex shrink-0 items-center justify-center rounded-md bg-brand text-[12px] font-bold tracking-wide text-brand-fg"
          style={{ width: size, height: size }}
        >
          {BRAND.logoInitials}
        </span>
      )}
      {withText && (
        <span className="min-w-0 leading-tight">
          <span className="block text-[15px] font-semibold text-fg">{BRAND.product}</span>
        </span>
      )}
    </span>
  );
}

// ── Badges ───────────────────────────────────────────────────────────────

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, tone: 'grey' };
  return (
    <span className={`chip tone-${s.tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full dot-${s.tone}`} />
      {s.label}
    </span>
  );
}

export function DeptTag({ name, short = false }) {
  const m = deptMeta(name);
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 text-[12.5px] text-muted">
      <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: m.color }} />
      <span className="truncate">{short ? m.code : name}</span>
    </span>
  );
}

export function TypeTag({ type }) {
  const t = DOC_TYPES[type];
  if (!t) return null;
  return (
    <span className="rounded border border-line px-1.5 py-px font-mono text-[10.5px] font-medium text-muted">{t.short}</span>
  );
}

export function OverdueTag() {
  return <span className="chip tone-red">Overdue</span>;
}

const AVATAR_COLORS = ['#2563eb', '#7c3aed', '#0891b2', '#ea580c', '#16a34a', '#db2777', '#ca8a04', '#475569'];

export function Avatar({ name = '?', size = 28 }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  const color = AVATAR_COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: color }}
      title={name}
    >
      {initials}
    </span>
  );
}

// ── Layout pieces ─────────────────────────────────────────────────────────

export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1">{eyebrow}</div>}
        <h1 className="text-[20px] font-semibold tracking-tight text-fg sm:text-[22px]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, body, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 ring-1 ring-line">
        <Icon className="h-5 w-5 text-subtle" />
      </span>
      <p className="mt-3 text-[14px] font-semibold text-fg">{title}</p>
      {body && <p className="mt-1 max-w-sm text-[13px] text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} />;
}

export { Modal, ToastProvider, useToast, useAction } from './client';
