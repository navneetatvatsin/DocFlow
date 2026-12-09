'use client';

import React, { useEffect } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Presentation,
  FileImage,
  FileArchive,
  FileCode2,
  Clock,
  CircleCheck,
  CircleX,
  X,
  Archive,
} from 'lucide-react';

export const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1))} ${sizes[i]}`;
};

export const timeAgo = (iso) => {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDate = (isoOrDate) => {
  if (!isoOrDate) return '—';
  return new Date(isoOrDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const FILE_META = {
  PDF: { label: 'PDF', tint: 'text-[#9a3b2e] bg-[#f7ebe6] ring-[#ecd5cc]', icon: FileText },
  EXCEL: { label: 'Excel', tint: 'text-accent-700 bg-accent-50 ring-accent-100', icon: FileSpreadsheet },
  PPT: { label: 'PPT', tint: 'text-[#9a6418] bg-[#f8efdf] ring-[#eddcbd]', icon: Presentation },
  WORD: { label: 'Word', tint: 'text-[#2f4f76] bg-[#e9eef5] ring-[#d3dce9]', icon: FileCode2 },
  IMAGE: { label: 'Image', tint: 'text-[#6b4a72] bg-[#f1eaf2] ring-[#e1d3e3]', icon: FileImage },
  ARCHIVE: { label: 'Archive', tint: 'text-stone-600 bg-stone-100 ring-stone-200', icon: FileArchive },
  OTHER: { label: 'File', tint: 'text-stone-600 bg-stone-100 ring-stone-200', icon: FileText },
};

export function FileGlyph({ category, size = 'md' }) {
  const meta = FILE_META[category] || FILE_META.OTHER;
  const Icon = meta.icon;
  const box = size === 'lg' ? 'h-12 w-12 rounded-xl' : size === 'sm' ? 'h-7 w-7 rounded-md' : 'h-9 w-9 rounded-lg';
  const icon = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ring-1 ring-inset ${meta.tint} ${box}`}>
      <Icon className={icon} />
    </span>
  );
}

export const STATUS_META = {
  PENDING_REVIEW: {
    label: 'Pending review',
    icon: Clock,
    cls: 'text-[#8a5a14]',
    dot: 'bg-[#c58a2b]',
  },
  APPROVED: {
    label: 'Approved',
    icon: CircleCheck,
    cls: 'text-accent-700',
    dot: 'bg-accent-600',
  },
  REJECTED: {
    label: 'Disapproved',
    icon: CircleX,
    cls: 'text-[#9a3b2e]',
    dot: 'bg-[#b5503f]',
  },
  DRAFT: { label: 'Draft', icon: Clock, cls: 'text-stone-600', dot: 'bg-stone-400' },
  ARCHIVED: { label: 'Archived', icon: Archive, cls: 'text-stone-600', dot: 'bg-stone-400' },
};

// Plain dot + label, the way you'd mark status on a printed register.
export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.DRAFT;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium ${meta.cls}`}>
      <span className={`h-[7px] w-[7px] rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

const AVATAR_TINTS = [
  'bg-accent-100 text-accent-800',
  'bg-[#efe3d3] text-[#7a5524]',
  'bg-[#e9eef5] text-[#2f4f76]',
  'bg-[#f3e2dd] text-[#8a3a2c]',
  'bg-stone-200 text-stone-700',
  'bg-[#ebe6f0] text-[#5b4a72]',
];

export function Avatar({ name = '?', size = 'md' }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const dims = size === 'sm' ? 'h-6 w-6 text-[10px]' : size === 'lg' ? 'h-10 w-10 text-sm' : 'h-8 w-8 text-xs';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${dims} ${
        AVATAR_TINTS[hash % AVATAR_TINTS.length]
      }`}
    >
      {initials}
    </span>
  );
}

export function BrandMark({ size = 'md', tone = 'ink', className = '' }) {
  const dims = size === 'lg' ? 'h-10 w-10 text-[18px]' : size === 'sm' ? 'h-7 w-7 text-[13px]' : 'h-8 w-8 text-[15px]';
  const colors = tone === 'paper' ? 'bg-paper text-ink' : 'bg-ink text-paper';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-md font-semibold leading-none ${colors} ${dims} ${className}`}
    >
      C
    </span>
  );
}

export function useEscape(handler, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => e.key === 'Escape' && handler();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handler, active]);
}

export function Modal({ open, onClose, title, subtitle, icon, children, footer, width = 'max-w-lg' }) {
  useEscape(onClose, open);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-stone-900/30 animate-fade-in" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative w-full ${width} max-h-[90vh] overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-panel animate-rise-in flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 px-6 py-4">
          <div className="flex items-start gap-3">
            {icon}
            <div>
              <h2 className="text-[15px] font-semibold text-stone-900">{title}</h2>
              {subtitle && <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>}
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost -mr-2 -mt-1 p-1.5" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-stone-100 bg-stone-50/60 px-6 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Toasts({ toasts, onDismiss }) {
  return (
    <div className="pointer-events-none fixed bottom-6 left-6 z-[70] flex w-[360px] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white px-3.5 py-3 text-[13px] shadow-lift animate-rise-in ${
            t.type === 'error' ? 'border-rose-200' : 'border-stone-200'
          }`}
        >
          {t.type === 'error' ? (
            <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <p className="flex-1 leading-snug text-stone-700">{t.text}</p>
          <button onClick={() => onDismiss(t.id)} className="text-stone-400 hover:text-stone-700 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
