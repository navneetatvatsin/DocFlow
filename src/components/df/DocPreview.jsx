'use client';

import React from 'react';
import { Download, FileQuestion } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { DOC_TYPES, fileExt } from '@/lib/docflow/constants';
import { formatDate } from './ui';

/**
 * In-browser preview. Uploaded files render natively (image / PDF).
 * Seeded demo documents have no binary, so we draw a realistic sheet instead.
 */
export default function DocPreview({ doc, version, height = 520 }) {
  if (version?.hasFile) {
    const src = `/api/df/file/${version.id}`;
    if (version.mimeType?.startsWith('image/')) {
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={src} alt={doc.title} className="mx-auto max-h-[600px] w-auto rounded border border-line bg-white object-contain" />;
    }
    if (version.mimeType === 'application/pdf') {
      return <iframe src={src} title={doc.title} className="w-full rounded border border-line bg-white" style={{ height }} />;
    }
    return (
      <div className="flex flex-col items-center justify-center rounded border border-dashed border-line-strong py-14 text-center">
        <FileQuestion className="h-8 w-8 text-subtle" />
        <p className="mt-2 text-[13px] text-muted">No in-browser preview for this file type.</p>
        <a href={`${src}?download=1`} className="btn-secondary mt-3">
          <Download className="h-4 w-4" /> Download {version.fileName}
        </a>
      </div>
    );
  }
  if (doc.docType === 'GENERAL') {
    return (
      <div className="flex flex-col items-center justify-center rounded border border-dashed border-line-strong py-14 text-center">
        <span className="flex h-14 w-12 items-center justify-center rounded border border-line-strong bg-surface-2 font-mono text-[11px] font-semibold text-muted">{fileExt(version?.fileName || doc.fileName)}</span>
        <p className="mt-3 text-[13px] font-medium text-fg">{version?.fileName || doc.fileName}</p>
        <p className="mt-1 text-[12px] text-subtle">Sample record. Files you upload open here or download in one click.</p>
      </div>
    );
  }
  return doc.docType === 'MATERIAL_REQUISITION' ? <RequisitionSheet doc={doc} version={version} /> : <DrawingSheet doc={doc} version={version} />;
}

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function stampFor(status) {
  if (status === 'FINALISED') return { text: 'APPROVED FOR CONSTRUCTION', color: '#15803d' };
  if (status === 'RETURNED') return { text: 'REJECTED – REVISE & RESEND', color: '#b91c1c' };
  if (status === 'DRAFT') return { text: 'DRAFT – NOT FOR CONSTRUCTION', color: '#64748b' };
  return { text: 'SENT FOR APPROVAL', color: '#1d4ed8' };
}

function DrawingSheet({ doc, version }) {
  const h = hash(doc.docCode + (version?.version || ''));
  const bays = 4 + (h % 4);
  const rows = 2 + (h % 3);
  const W = 800;
  const H = 520;
  const plan = { x: 60, y: 50, w: 520, h: 330 };
  const bw = plan.w / bays;
  const rh = plan.h / rows;
  const stamp = stampFor(doc.status);
  const rev = version?.version?.replace('v', '') || '1';
  return (
    <div className="overflow-hidden rounded border border-line bg-white">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full text-slate-700" role="img" aria-label={`Preview of ${doc.title}`}>
        <rect x="8" y="8" width={W - 16} height={H - 16} fill="none" stroke="currentColor" strokeWidth="1.5" />
        <rect x="16" y="16" width={W - 32} height={H - 32} fill="none" stroke="currentColor" strokeWidth="0.5" />
        {/* grid references */}
        {Array.from({ length: bays + 1 }).map((_, i) => (
          <g key={`gx${i}`}>
            <line x1={plan.x + i * bw} y1={plan.y - 18} x2={plan.x + i * bw} y2={plan.y + plan.h + 10} stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="8 3 2 3" />
            <circle cx={plan.x + i * bw} cy={plan.y - 26} r="8" fill="white" stroke="#475569" strokeWidth="0.8" />
            <text x={plan.x + i * bw} y={plan.y - 23} fontSize="9" textAnchor="middle" fill="#334155">{i + 1}</text>
          </g>
        ))}
        {Array.from({ length: rows + 1 }).map((_, j) => (
          <g key={`gy${j}`}>
            <line x1={plan.x - 18} y1={plan.y + j * rh} x2={plan.x + plan.w + 10} y2={plan.y + j * rh} stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="8 3 2 3" />
            <circle cx={plan.x - 26} cy={plan.y + j * rh} r="8" fill="white" stroke="#475569" strokeWidth="0.8" />
            <text x={plan.x - 26} y={plan.y + j * rh + 3} fontSize="9" textAnchor="middle" fill="#334155">{String.fromCharCode(65 + j)}</text>
          </g>
        ))}
        {/* slab / walls */}
        <rect x={plan.x} y={plan.y} width={plan.w} height={plan.h} fill="#f1f5f9" stroke="#1e293b" strokeWidth="2" />
        {Array.from({ length: bays + 1 }).flatMap((_, i) =>
          Array.from({ length: rows + 1 }).map((__, j) => (
            <rect key={`c${i}${j}`} x={plan.x + i * bw - 6} y={plan.y + j * rh - 6} width="12" height="12" fill="#334155" />
          ))
        )}
        {/* features vary by drawing */}
        <rect x={plan.x + bw * ((h % (bays - 1)) + 0.25)} y={plan.y + rh * 0.3} width={bw * 1.5} height={rh * 0.8} fill="none" stroke="#2563eb" strokeWidth="1.4" />
        <line x1={plan.x + bw * ((h % (bays - 1)) + 0.25)} y1={plan.y + rh * 0.3} x2={plan.x + bw * ((h % (bays - 1)) + 1.75)} y2={plan.y + rh * 1.1} stroke="#2563eb" strokeWidth="0.8" />
        <path d={`M ${plan.x + 10} ${plan.y + plan.h - 30} h ${bw * 1.2} v 20 h -${bw * 1.2} z`} fill="none" stroke="#0f766e" strokeWidth="1.2" />
        {Array.from({ length: 6 }).map((_, k) => (
          <line key={`st${k}`} x1={plan.x + 10 + k * (bw * 0.2)} y1={plan.y + plan.h - 30} x2={plan.x + 10 + k * (bw * 0.2)} y2={plan.y + plan.h - 10} stroke="#0f766e" strokeWidth="0.6" />
        ))}
        {/* dimension line */}
        <line x1={plan.x} y1={plan.y + plan.h + 26} x2={plan.x + plan.w} y2={plan.y + plan.h + 26} stroke="#475569" strokeWidth="0.7" />
        <text x={plan.x + plan.w / 2} y={plan.y + plan.h + 22} fontSize="9" textAnchor="middle" fill="#475569">{(bays * 7.5).toFixed(1)} m (c/c)</text>
        {/* revision cloud on later versions */}
        {Number(rev) > 1 && (
          <g>
            <ellipse cx={plan.x + plan.w * 0.7} cy={plan.y + plan.h * 0.6} rx="48" ry="30" fill="none" stroke="#dc2626" strokeWidth="1.2" strokeDasharray="3 3" />
            <polygon points={`${plan.x + plan.w * 0.7 + 40},${plan.y + plan.h * 0.6 - 34} ${plan.x + plan.w * 0.7 + 54},${plan.y + plan.h * 0.6 - 34} ${plan.x + plan.w * 0.7 + 47},${plan.y + plan.h * 0.6 - 46}`} fill="none" stroke="#dc2626" />
            <text x={plan.x + plan.w * 0.7 + 47} y={plan.y + plan.h * 0.6 - 36} fontSize="7" textAnchor="middle" fill="#dc2626">{rev}</text>
          </g>
        )}
        {/* stamp */}
        <g transform={`rotate(-8 ${plan.x + plan.w - 110} ${plan.y + 40})`}>
          <rect x={plan.x + plan.w - 215} y={plan.y + 22} width="210" height="30" fill="white" fillOpacity="0.8" stroke={stamp.color} strokeWidth="2" rx="3" />
          <text x={plan.x + plan.w - 110} y={plan.y + 41} fontSize="10" fontWeight="700" letterSpacing="1" textAnchor="middle" fill={stamp.color}>{stamp.text}</text>
        </g>
        {/* title block */}
        <g fontFamily="Segoe UI, Arial, sans-serif" fill="#0f172a">
          <rect x="610" y="16" width="174" height={H - 32} fill="white" stroke="currentColor" strokeWidth="0.8" />
          <text x="622" y="40" fontSize="11" fontWeight="700">{BRAND.product}</text>
          <text x="622" y="54" fontSize="8" fill="#64748b">Engineering & Construction</text>
          <line x1="610" y1="66" x2="784" y2="66" stroke="currentColor" strokeWidth="0.6" />
          <text x="622" y="82" fontSize="7.5" fill="#64748b">PROJECT</text>
          <text x="622" y="95" fontSize="9" fontWeight="600">{doc.projectName}</text>
          <text x="622" y="114" fontSize="7.5" fill="#64748b">SITE</text>
          <text x="622" y="127" fontSize="9">{doc.siteName}</text>
          <line x1="610" y1="140" x2="784" y2="140" stroke="currentColor" strokeWidth="0.6" />
          <text x="622" y="156" fontSize="7.5" fill="#64748b">DRAWING TITLE</text>
          {wrap(doc.title.replace(/ Rev [A-Z]$/, ''), 26).map((line, i) => (
            <text key={i} x="622" y={170 + i * 12} fontSize="9.5" fontWeight="600">{line}</text>
          ))}
          <line x1="610" y1="220" x2="784" y2="220" stroke="currentColor" strokeWidth="0.6" />
          {[
            ['DRAWING NO.', doc.meta?.drawingNo || doc.docCode],
            ['REVISION', `${doc.meta?.revision || 'A'} (${version?.version || 'v1'})`],
            ['SCALE', doc.meta?.scale || '1:100'],
            ['DISCIPLINE', doc.meta?.discipline || 'Structural'],
            ['DATE', formatDate(version?.createdAt || doc.createdAt)],
            ['DRAWN BY', version?.authorName || doc.uploadedBy],
          ].map(([k, val], i) => (
            <g key={k}>
              <text x="622" y={240 + i * 30} fontSize="7.5" fill="#64748b">{k}</text>
              <text x="622" y={252 + i * 30} fontSize="9.5" fontWeight="600">{val}</text>
            </g>
          ))}
          <line x1="610" y1="420" x2="784" y2="420" stroke="currentColor" strokeWidth="0.6" />
          <text x="622" y="438" fontSize="7.5" fill="#64748b">APPROVALS</text>
          {(doc.route || []).filter((s) => s.state === 'done').slice(0, 4).map((s, i) => (
            <text key={i} x="622" y={452 + i * 12} fontSize="8">✓ {s.department.split(' ')[0]} – {s.actor}</text>
          ))}
        </g>
      </svg>
    </div>
  );
}

function wrap(text, n) {
  const words = text.split(' ');
  const lines = [''];
  for (const w of words) {
    if ((lines[lines.length - 1] + ' ' + w).trim().length > n) lines.push(w);
    else lines[lines.length - 1] = `${lines[lines.length - 1]} ${w}`.trim();
  }
  return lines.slice(0, 4);
}

function RequisitionSheet({ doc, version }) {
  const m = doc.meta || {};
  const stamp = stampFor(doc.status);
  return (
    <div className="overflow-x-auto rounded border border-line bg-white p-5 text-slate-800 sm:p-7">
      <div className="min-w-[520px]">
        <div className="flex items-start justify-between border-b-2 border-slate-800 pb-3">
          <div>
            <p className="text-[15px] font-bold">{BRAND.product}</p>
            <p className="text-[11px] text-slate-500">Stores & Procurement</p>
          </div>
          <div className="text-right">
            <p className="text-[14px] font-bold tracking-wide">MATERIAL REQUISITION</p>
            <p className="font-mono text-[12px]">{doc.docCode} · {version?.version || 'v1'}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[12px]">
          <p><span className="text-slate-500">Project:</span> {doc.projectName}</p>
          <p><span className="text-slate-500">Date raised:</span> {formatDate(doc.createdAt)}</p>
          <p><span className="text-slate-500">Deliver to:</span> {m.site || doc.siteName}</p>
          <p><span className="text-slate-500">Required on site:</span> {formatDate(m.requiredDate)}</p>
          <p><span className="text-slate-500">Raised by:</span> {doc.uploadedBy} ({doc.department})</p>
          <p><span className="text-slate-500">Cost code:</span> <span className="font-mono">{m.costCode}</span></p>
        </div>
        <table className="mt-4 w-full border border-slate-300 text-[12px]">
          <thead className="bg-slate-100">
            <tr>
              {['#', 'Item description', 'Qty', 'Unit', 'Required by'].map((h) => (
                <th key={h} className="border border-slate-300 px-2 py-1.5 text-left font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 px-2 py-1.5">1</td>
              <td className="border border-slate-300 px-2 py-1.5">{m.item}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{Number(m.qty || 0).toLocaleString('en-IN')}</td>
              <td className="border border-slate-300 px-2 py-1.5">{m.unit}</td>
              <td className="border border-slate-300 px-2 py-1.5">{formatDate(m.requiredDate)}</td>
            </tr>
            {[2, 3].map((n) => (
              <tr key={n}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <td key={i} className="h-7 border border-slate-300 px-2" />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(doc.route || []).filter((s) => s.mode === 'APPROVAL').slice(0, 4).map((s, i) => (
            <div key={i} className="border-t border-slate-400 pt-1 text-[11px]">
              <p className="font-semibold">{s.department}</p>
              <p className={s.state === 'done' ? 'text-green-700' : 'text-slate-400'}>
                {s.state === 'done' ? `✓ ${s.actor}, ${formatDate(s.at)}` : s.state === 'returned' ? `✕ Returned by ${s.actor}` : 'Pending'}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-5 inline-block -rotate-3 rounded border-2 px-3 py-1 text-[11px] font-bold tracking-widest" style={{ color: stamp.color, borderColor: stamp.color }}>
          {doc.status === 'FINALISED' ? 'APPROVED – RELEASE FOR PURCHASE' : stamp.text}
        </div>
        <p className="mt-3 text-[10.5px] text-slate-400">Generated by {BRAND.product} · {DOC_TYPES[doc.docType]?.label}</p>
      </div>
    </div>
  );
}
