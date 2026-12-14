'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronRight,
  Send,
  CheckCircle2,
  CornerUpLeft,
  Upload,
  Loader2,
  History,
  MessageSquare,
  ScrollText,
  Info,
  RotateCcw,
  GitCompare,
  Download,
  Eye,
  Share2,
  Trash2,
  Mail,
  Bell,
  Lock,
} from 'lucide-react';
import { DOC_TYPES, DEPARTMENT_NAMES, TRASH_DAYS, canManageTrash, fileExt } from '@/lib/docflow/constants';
import { isOverdue } from '@/lib/docflow/workflow';
import {
  addComment,
  finaliseStep,
  restoreVersion,
  shareDocument,
  deleteDocument,
  returnDoc,
  sendToHod,
  uploadVersion,
} from '@/lib/docflow/actions';
import WorkflowTracker from './WorkflowTracker';
import DocPreview from './DocPreview';
import { Avatar, DeptTag, Modal, OverdueTag, StatusBadge, TypeTag, formatBytes, formatDate, timeAgo, useAction } from './ui';

const AUDIT_TONE = {
  SHARED: 'dot-blue',
  FINALISED: 'dot-green',
  AUTO_ROUTED: 'dot-blue',
  FORWARDED: 'dot-blue',
  RETURNED: 'dot-red',
  SENT_TO_HOD: 'dot-amber',
  RESUBMITTED: 'dot-amber',
  VERSION_UPLOADED: 'bg-[rgb(var(--t-violet))]',
  RESTORED: 'bg-[rgb(var(--t-violet))]',
};

export default function DocumentDetail({ user, doc, access, hods, versions, comments, audit, people }) {
  const { run, busyKey } = useAction();
  const router = useRouter();
  const [tab, setTab] = useState('versions');
  const [previewId, setPreviewId] = useState(versions[0]?.id);
  const latestId = versions[0]?.id;
  useEffect(() => setPreviewId(latestId), [latestId]);
  const [modal, setModal] = useState(null); // 'return' | 'forward' | 'upload' | 'compare'
  const [compare, setCompare] = useState([]);
  const [viewer, setViewer] = useState(null); // version id shown full screen

  const step = doc.route[doc.currentStep];
  const inFlight = ['PENDING', 'FORWARDED'].includes(doc.status);
  const isHodHere = inFlight && user.role === 'HOD' && user.department === step?.department;
  const canEdit = access === 'EDIT' && user.role !== 'ADMIN';
  // After approval, the approving HOD or the owning department's HOD can share it (view only).
  const canShare = doc.status === 'FINALISED' && user.role === 'HOD';
  const sharedWith = people.filter((p) => (doc.meta?.sharedUsers || []).includes(p.id));
  const canSend = canEdit && user.department === doc.department && ['DRAFT', 'RETURNED'].includes(doc.status);
  // HODs can clear out documents left pending or rejected (they go to Recently deleted).
  const canDelete = ['PENDING', 'FORWARDED', 'RETURNED'].includes(doc.status) && (user.role === 'HOD' || user.role === 'ADMIN') && canManageTrash(user, doc);
  const previewVersion = versions.find((v) => v.id === previewId) || versions[0];
  const overdue = isOverdue(doc);

  const statusLine = (() => {
    if (doc.status === 'DRAFT') return 'Draft. Not sent to any HOD yet.';
    if (doc.status === 'RETURNED') return `Rejected by ${step?.actor} (${step?.department} HOD). ${doc.uploadedBy} can revise and send it again.`;
    if (doc.status === 'FINALISED') return `Approved by ${step?.actor} (${step?.department} HOD) on ${formatDate(doc.finalisedAt, true)}.`;
    return `Waiting for ${hods[step?.department]?.name || 'HOD'} (${step?.department} HOD) since ${formatDate(doc.heldSince, true)}${overdue ? '. Past the 48-hour target.' : '.'}`;
  })();

  return (
    <div className="animate-fade-in">
      {/* Breadcrumb */}
      <nav className="mb-3 flex flex-wrap items-center gap-1 text-[12.5px] text-muted">
        <Link href="/documents" className="hover:text-fg">Documents</Link>
        <ChevronRight className="h-3 w-3 text-subtle" />
        <Link href={`/projects/${doc.projectId}`} className="hover:text-fg">{doc.projectName}</Link>
        <ChevronRight className="h-3 w-3 text-subtle" />
        <span>{doc.department}</span>
        <ChevronRight className="h-3 w-3 text-subtle" />
        <span className="text-fg">{DOC_TYPES[doc.docType]?.label}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12.5px] text-subtle">{doc.docCode}</span>
            <TypeTag type={doc.docType} />
            <StatusBadge status={doc.status} />
            {overdue && <OverdueTag />}
            {access === 'VIEW' && (
              <button type="button" onClick={() => setViewer(previewVersion?.id)} className="chip tone-grey cursor-pointer hover:opacity-80" title="Open the file">
                <Eye className="h-3 w-3" /> View only · open file
              </button>
            )}
          </div>
          <h1 className="mt-1.5 text-[20px] font-semibold leading-snug tracking-tight text-fg sm:text-[22px]">{doc.title}</h1>
          <p className="mt-1 text-[13px] text-muted">{statusLine}</p>
        </div>

        <div className="flex flex-wrap gap-2 lg:justify-end">
          <button className="btn-secondary" onClick={() => setViewer(versions[0]?.id)}>
            <Eye className="h-4 w-4" /> View file
          </button>
          {canSend && (
            <button className="btn-primary" onClick={() => setModal('send')}>
              <Send className="h-4 w-4" />
              {doc.status === 'RETURNED' ? 'Send again' : 'Send to HOD'}
            </button>
          )}
          {canEdit && doc.status !== 'FINALISED' && (
            <button className="btn-secondary" onClick={() => setModal('upload')}>
              <Upload className="h-4 w-4" /> New version
            </button>
          )}
          {isHodHere && (
            <>
              <button className="btn-success" disabled={busyKey === 'final'} onClick={() => run(() => finaliseStep(doc.id), { key: 'final' })}>
                {busyKey === 'final' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Approve
              </button>
              <button className="btn-danger" onClick={() => setModal('return')}>
                <CornerUpLeft className="h-4 w-4" /> Reject
              </button>
            </>
          )}
          {canShare && (
            <button className="btn-primary" onClick={() => setModal('share')}>
              <Share2 className="h-4 w-4" /> Share (view only)
            </button>
          )}
          {canDelete && (
            <button className="btn-ghost text-red" onClick={() => setModal('delete')}>
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
      </div>

      {/* Workflow tracker */}
      <section className="card mt-5 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-title">Approval</h2>
          <span className="text-[12px] text-subtle">Only the HOD it is sent to can approve or reject</span>
        </div>
        <WorkflowTracker doc={doc} hods={hods} />
        {isHodHere && (
          <p className="mt-4 rounded-md bg-brand-soft px-3 py-2 text-[12.5px] text-fg">
            <Info className="mr-1 inline h-3.5 w-3.5 text-brand" />
            This document was sent to you for a decision. Approve it or reject it with a reason;{' '}
            <strong>{doc.uploadedBy}</strong> is notified either way.
          </p>
        )}
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Preview */}
        <section className="card p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title">
              Preview <span className="font-normal text-subtle">· {previewVersion?.version}{previewVersion?.id === versions[0]?.id ? ' (latest)' : ''}</span>
            </h2>
            {previewVersion?.hasFile && (
              <a href={`/api/df/file/${previewVersion.id}?download=1`} className="btn-ghost text-[12.5px]">
                <Download className="h-4 w-4" /> Download
              </a>
            )}
          </div>
          <DocPreview doc={doc} version={previewVersion} />
        </section>

        {/* Details */}
        <aside className="space-y-4">
          <section className="card p-4">
            <h2 className="section-title">Details</h2>
            <dl className="mt-3 space-y-2.5 text-[13px]">
              <Row k="Project"><Link href={`/projects/${doc.projectId}`} className="text-brand hover:underline">{doc.projectName}</Link></Row>
              <Row k="Site">{doc.siteName}</Row>
              <Row k="Department"><DeptTag name={doc.department} /></Row>
              <Row k="Raised by">{doc.uploadedBy}</Row>
              <Row k="Created">{formatDate(doc.createdAt, true)}</Row>
              {doc.docType === 'MATERIAL_REQUISITION' ? (
                <>
                  <Row k="Item">{doc.meta.item}</Row>
                  <Row k="Quantity"><span className="num">{Number(doc.meta.qty).toLocaleString('en-IN')} {doc.meta.unit}</span></Row>
                  <Row k="Required on site">{formatDate(doc.meta.requiredDate)}</Row>
                  <Row k="Deliver to">{doc.meta.site}</Row>
                  <Row k="Cost code"><span className="font-mono text-[12px]">{doc.meta.costCode}</span></Row>
                </>
              ) : doc.docType === 'GENERAL' ? (
                <>
                  <Row k="File">{doc.fileName}</Row>
                  <Row k="Type"><span className="chip tone-grey">{fileExt(doc.fileName)}</span></Row>
                  <Row k="Size">{formatBytes(doc.sizeBytes)}</Row>
                </>
              ) : (
                <>
                  <Row k="Drawing no.">{doc.meta.drawingNo || doc.docCode}</Row>
                  <Row k="Revision">{doc.meta.revision}</Row>
                  <Row k="Scale">{doc.meta.scale}</Row>
                  <Row k="Discipline">{doc.meta.discipline}</Row>
                </>
              )}
            </dl>
            {doc.description && <p className="mt-3 border-t border-line pt-3 text-[12.5px] text-muted">{doc.description}</p>}
          </section>
          {(sharedWith.length > 0 || canShare) && (
            <section className="card p-4">
              <h2 className="section-title">Shared with (view only)</h2>
              {sharedWith.length ? (
                <ul className="mt-2 space-y-2">
                  {sharedWith.map((p) => (
                    <li key={p.id} className="flex items-center gap-2 text-[13px]">
                      <Avatar name={p.name} size={24} />
                      <span className="min-w-0 flex-1 truncate text-fg">{p.name}</span>
                      <span className="text-[11.5px] text-subtle">{p.role === 'HOD' ? `${p.department} HOD` : p.department}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[12.5px] text-muted">Not shared yet. Use “Share (view only)” to send it to other HODs or members.</p>
              )}
            </section>
          )}
          <section className="card p-4">
            <h2 className="section-title">Alerts</h2>
            <p className="mt-1 text-[12.5px] text-muted">Every hand-off notifies the next person by email and in-app notification.</p>
            <div className="mt-2.5 flex flex-wrap gap-2 text-[12px]">
              <span className="chip tone-blue"><Mail className="h-3 w-3" /> Email</span>
              <span className="chip tone-green"><Bell className="h-3 w-3" /> In-app</span>
            </div>
          </section>
        </aside>
      </div>

      {/* Tabs */}
      <section className="card mt-4">
        <div className="flex overflow-x-auto border-b border-line px-2">
          {[
            ['versions', History, `Versions (${versions.length})`],
            ['comments', MessageSquare, `Comments (${comments.length})`],
            ['audit', ScrollText, `Audit trail (${audit.length})`],
          ].map(([key, Icon, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-[13px] cursor-pointer ${
                tab === key ? 'border-brand font-medium text-fg' : 'border-transparent text-muted hover:text-fg'
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
        <div className="p-4">
          {tab === 'versions' && (
            <Versions
              versions={versions}
              canRestore={canEdit && doc.status !== 'FINALISED'}
              previewId={previewVersion?.id}
              onPreview={(id) => {
                setPreviewId(id);
                setViewer(id);
              }}
              compare={compare}
              setCompare={setCompare}
              onCompare={() => setModal('compare')}
              onRestore={(v) => run(() => restoreVersion(doc.id, v.id), { key: `restore-${v.id}` })}
              busyKey={busyKey}
            />
          )}
          {tab === 'comments' && <Comments doc={doc} comments={comments} people={people} user={user} />}
          {tab === 'audit' && (
            <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-line">
              {audit.map((a) => (
                <li key={a.id} className="relative flex gap-3 pl-5">
                  <span className={`absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full ring-2 ring-surface ${AUDIT_TONE[a.action] || 'bg-line-strong'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-fg">{a.details}</p>
                    <p className="mt-0.5 text-[11.5px] text-subtle">
                      {a.actor}{a.actorDept ? ` · ${a.actorDept}` : ''} · {formatDate(a.createdAt, true)}
                    </p>
                  </div>
                  <span className="hidden shrink-0 rounded border border-line px-1.5 py-px font-mono text-[10px] text-subtle sm:block">{a.action}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <ReturnModal open={modal === 'return'} onClose={() => setModal(null)} doc={doc} run={run} busy={busyKey === 'return'} />
      <FileViewer doc={doc} version={versions.find((v) => v.id === viewer)} onClose={() => setViewer(null)} />
      <ShareModal open={modal === 'share'} onClose={() => setModal(null)} doc={doc} user={user} people={people} run={run} busy={busyKey === 'share'} />
      <SendModal open={modal === 'send'} onClose={() => setModal(null)} doc={doc} hods={hods} run={run} busy={busyKey === 'send'} />
      <UploadModal open={modal === 'upload'} onClose={() => setModal(null)} doc={doc} hods={hods} run={run} busy={busyKey === 'upload'} />
      <Modal
        open={modal === 'delete'}
        onClose={() => setModal(null)}
        title={`Delete ${doc.docCode}?`}
        subtitle={`It moves to Recently deleted, where it can be restored for ${TRASH_DAYS} days. ${doc.uploadedBy} will be notified.`}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setModal(null)}>Cancel</button>
            <button
              className="btn-danger"
              disabled={busyKey === 'delete'}
              onClick={() => run(() => deleteDocument(doc.id), { key: 'delete', onSuccess: () => { setModal(null); router.push('/deleted'); } })}
            >
              {busyKey === 'delete' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete
            </button>
          </>
        }
      />
      <CompareModal open={modal === 'compare'} onClose={() => setModal(null)} doc={doc} versions={versions.filter((v) => compare.includes(v.id))} />
    </div>
  );
}

function Row({ k, children }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
      <dt className="text-subtle">{k}</dt>
      <dd className="min-w-0 text-fg">{children}</dd>
    </div>
  );
}

function Versions({ versions, canRestore, previewId, onPreview, compare, setCompare, onCompare, onRestore, busyKey }) {
  const toggle = (id) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c.slice(-1), id]));
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-muted">Tick two versions to compare them side by side.</p>
        <button className="btn-secondary" disabled={compare.length !== 2} onClick={onCompare}>
          <GitCompare className="h-4 w-4" /> Compare {compare.length === 2 ? versions.filter((v) => compare.includes(v.id)).map((v) => v.version).reverse().join(' ↔ ') : ''}
        </button>
      </div>
      <ul className="divide-y divide-line rounded-md border border-line">
        {versions.map((v, i) => (
          <li key={v.id} className={`flex flex-wrap items-center gap-3 px-3 py-2.5 ${previewId === v.id ? 'bg-brand-soft/50' : ''}`}>
            <input type="checkbox" className="h-4 w-4 cursor-pointer accent-[rgb(var(--brand))]" checked={compare.includes(v.id)} onChange={() => toggle(v.id)} aria-label={`Select ${v.version} to compare`} />
            <span className="w-9 font-mono text-[13px] font-semibold text-fg">{v.version}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-fg">
                {v.changeNote}
                {i === 0 && <span className="chip tone-blue ml-2 py-0 text-[10.5px]">Latest</span>}
              </p>
              <p className="text-[11.5px] text-subtle">
                {v.authorName} · {formatDate(v.createdAt, true)} · {formatBytes(v.sizeBytes)} · {v.fileName}
              </p>
            </div>
            <div className="flex gap-1.5">
              <button className="btn-ghost px-2 py-1 text-[12.5px]" onClick={() => onPreview(v.id)}>
                <Eye className="h-3.5 w-3.5" /> View
              </button>
              {canRestore && i !== 0 && (
                <button className="btn-secondary px-2 py-1 text-[12.5px]" disabled={busyKey === `restore-${v.id}`} onClick={() => onRestore(v)}>
                  {busyKey === `restore-${v.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />} Restore
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Comments({ doc, comments, people, user }) {
  const { run, busyKey } = useAction();
  const [text, setText] = useState('');
  const [mention, setMention] = useState(null); // { query, start }
  const ref = useRef(null);
  const suggestions = useMemo(() => {
    if (!mention) return [];
    const q = mention.query.toLowerCase();
    return people.filter((p) => p.id !== user.id && p.name.toLowerCase().includes(q)).slice(0, 6);
  }, [mention, people, user.id]);

  const onChange = (e) => {
    const value = e.target.value;
    setText(value);
    const caret = e.target.selectionStart;
    const before = value.slice(0, caret);
    const m = before.match(/@([A-Za-z]*(?: [A-Za-z]*)?)$/);
    setMention(m ? { query: m[1], start: caret - m[0].length } : null);
  };
  const pick = (p) => {
    const caret = ref.current.selectionStart;
    const next = `${text.slice(0, mention.start)}@${p.name} ${text.slice(caret)}`;
    setText(next);
    setMention(null);
    requestAnimationFrame(() => ref.current?.focus());
  };

  const render = (body) =>
    body.split(/(@[A-Z][a-z]+ [A-Z][a-z]+)/g).map((part, i) =>
      part.startsWith('@') && people.some((p) => `@${p.name}` === part) ? (
        <span key={i} className="rounded bg-brand-soft px-1 font-medium text-brand">{part}</span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );

  return (
    <div>
      {comments.length === 0 && <p className="mb-4 text-[13px] text-subtle">No comments yet. Start the discussion below.</p>}
      <ul className="space-y-4">
        {comments.map((c) => (
          <li key={c.id} className="flex gap-3">
            <Avatar name={c.author} size={30} />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px]">
                <span className="font-medium text-fg">{c.author}</span> <span className="text-subtle" suppressHydrationWarning>· {c.authorDept} · {timeAgo(c.createdAt)}</span>
              </p>
              <p className="mt-1 whitespace-pre-wrap text-[13.5px] text-fg">{render(c.body)}</p>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="relative mt-5 border-t border-line pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addComment(doc.id, text), { key: 'comment', onSuccess: () => setText('') });
        }}
      >
        <textarea
          ref={ref}
          rows={3}
          value={text}
          onChange={onChange}
          onKeyDown={(e) => {
            if (mention && suggestions.length && (e.key === 'Enter' || e.key === 'Tab')) {
              e.preventDefault();
              pick(suggestions[0]);
            }
          }}
          placeholder="Write a comment. Type @ to mention someone; they'll be notified."
          className="input"
        />
        {mention && suggestions.length > 0 && (
          <ul className="absolute bottom-[calc(100%-1rem)] left-0 z-10 w-72 overflow-hidden rounded-md border border-line bg-surface shadow-pop">
            {suggestions.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => pick(p)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-2 cursor-pointer">
                  <Avatar name={p.name} size={22} />
                  <span className="text-[13px] text-fg">{p.name}</span>
                  <span className="ml-auto truncate text-[11px] text-subtle">{p.role === 'ADMIN' ? 'Admin' : p.department}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 flex justify-end">
          <button className="btn-primary" disabled={!text.trim() || busyKey === 'comment'}>
            {busyKey === 'comment' && <Loader2 className="h-4 w-4 animate-spin" />} Post comment
          </button>
        </div>
      </form>
    </div>
  );
}

function ReturnModal({ open, onClose, doc, run, busy }) {
  const [text, setText] = useState('');
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reject document"
      subtitle={`${doc.uploadedBy} will be notified with your reason.`}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-danger"
            disabled={busy || text.trim().length < 3}
            onClick={() => run(() => returnDoc(doc.id, text), { key: 'return', onSuccess: () => { setText(''); onClose(); } })}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CornerUpLeft className="h-4 w-4" />} Reject
          </button>
        </>
      }
    >
      <label className="label" htmlFor="ret">Reason</label>
      <textarea id="ret" rows={4} className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Invert levels don't match the approved grading plan; revise sheet 2." autoFocus />
      <p className="mt-1.5 text-[12px] text-subtle">The uploader sees this in their notifications.</p>
    </Modal>
  );
}

function FileViewer({ doc, version, onClose }) {
  if (!version) return null;
  return (
    <Modal open onClose={onClose} title={version.fileName || doc.title} subtitle={`${doc.docCode} · ${version.version}`} width="max-w-6xl">
      <DocPreview doc={doc} version={version} height={640} />
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        {version.hasFile && (
          <>
            <a href={`/api/df/file/${version.id}`} target="_blank" rel="noreferrer" className="btn-secondary">
              <Eye className="h-4 w-4" /> Open in new tab
            </a>
            <a href={`/api/df/file/${version.id}?download=1`} className="btn-primary">
              <Download className="h-4 w-4" /> Download
            </a>
          </>
        )}
      </div>
    </Modal>
  );
}

function ShareModal({ open, onClose, doc, user, people, run, busy }) {
  const already = new Set(doc.meta?.sharedUsers || []);
  const candidates = people.filter((p) => p.id !== user.id && p.role !== 'ADMIN' && !already.has(p.id));
  const [picked, setPicked] = useState([]);
  const [note, setNote] = useState('');
  const [q, setQ] = useState('');
  const toggle = (id) => setPicked((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id]));
  const shown = candidates.filter((p) => `${p.name} ${p.department}`.toLowerCase().includes(q.toLowerCase()));
  const byDept = DEPARTMENT_NAMES.map((d) => ({ d, list: shown.filter((p) => p.department === d).sort((a, b) => (a.role === 'HOD' ? -1 : b.role === 'HOD' ? 1 : 0)) })).filter((g) => g.list.length);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share approved document"
      subtitle="People you pick can open and download it, but cannot change, approve or reject it."
      width="max-w-2xl"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            disabled={busy || !picked.length}
            onClick={() => run(() => shareDocument(doc.id, picked, note), { key: 'share', onSuccess: () => { setPicked([]); setNote(''); onClose(); } })}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />} Share with {picked.length || ''} {picked.length === 1 ? 'person' : 'people'}
          </button>
        </>
      }
    >
      <input className="input mb-3 py-1.5" placeholder="Search name or department" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="max-h-[45vh] space-y-3 overflow-y-auto pr-1">
        {byDept.map(({ d, list }) => {
          const all = list.every((p) => picked.includes(p.id));
          return (
            <div key={d}>
              <div className="mb-1 flex items-center justify-between">
                <DeptTag name={d} />
                <button
                  type="button"
                  className="text-[12px] text-brand hover:underline cursor-pointer"
                  onClick={() => setPicked((x) => (all ? x.filter((i) => !list.some((p) => p.id === i)) : [...new Set([...x, ...list.map((p) => p.id)])]))}
                >
                  {all ? 'Clear' : 'Select whole department'}
                </button>
              </div>
              <div className="grid gap-1 sm:grid-cols-2">
                {list.map((p) => (
                  <label key={p.id} className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[13px] cursor-pointer ${picked.includes(p.id) ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-strong'}`}>
                    <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
                    <span className="min-w-0 flex-1 truncate text-fg">{p.name}</span>
                    <span className="text-[11px] text-subtle">{p.role === 'HOD' ? 'HOD' : 'Member'}</span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
        {!byDept.length && <p className="text-[13px] text-subtle">Everyone has access already.</p>}
      </div>
      <label className="label mt-3" htmlFor="share-note">Note (optional)</label>
      <input id="share-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Approved drawing for site execution" />
    </Modal>
  );
}

function SendModal({ open, onClose, doc, hods, run, busy }) {
  const [dept, setDept] = useState(doc.route?.[0]?.department || doc.department);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Send to HOD"
      subtitle="Pick the department. Only that department's HOD can approve or reject it."
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy || !dept} onClick={() => run(() => sendToHod(doc.id, dept), { key: 'send', onSuccess: onClose })}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send to {dept} HOD
          </button>
        </>
      }
    >
      <div className="grid gap-1.5 sm:grid-cols-2">
        {DEPARTMENT_NAMES.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDept(d)}
            className={`flex flex-col items-start rounded-md border px-3 py-2 text-left cursor-pointer ${dept === d ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-strong'}`}
          >
            <DeptTag name={d} />
            <span className="mt-0.5 text-[12px] text-muted">{hods[d]?.name || 'No HOD assigned'}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

function UploadModal({ open, onClose, doc, hods, run, busy }) {
  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const canResend = ['RETURNED', 'DRAFT'].includes(doc.status);
  const [resend, setResend] = useState(true);
  const [dept, setDept] = useState(doc.route?.[0]?.department || doc.department);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Upload a new version"
      subtitle={`${doc.docCode} is currently at ${doc.version}. The previous versions stay in history.`}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            disabled={busy || !note.trim()}
            onClick={() => {
              const fd = new FormData();
              fd.set('documentId', doc.id);
              fd.set('note', note);
              if (file) fd.set('file', file);
              if (canResend && resend) fd.set('sendTo', dept);
              run(() => uploadVersion(fd), { key: 'upload', onSuccess: () => { setFile(null); setNote(''); onClose(); } });
            }}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {canResend && resend ? `Upload & send to ${dept} HOD` : 'Upload'}
          </button>
        </>
      }
    >
      <label className="label" htmlFor="vf">File (any type, up to 4 MB)</label>
      <input id="vf" type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="input py-1.5 file:mr-3 file:rounded file:border-0 file:bg-surface-2 file:px-2 file:py-1 file:text-[12.5px]" />
      <p className="mt-1 text-[11.5px] text-subtle">Optional in the demo. Without a file, the preview shows the revised sheet.</p>
      <label className="label mt-3" htmlFor="vn">What changed?</label>
      <input id="vn" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Re-routed chilled water line at grid C/7" />
      {canResend && (
        <div className="mt-3 rounded-md border border-line p-3">
          <label className="flex items-center gap-2 text-[13px] text-fg cursor-pointer">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" checked={resend} onChange={(e) => setResend(e.target.checked)} />
            {doc.status === 'RETURNED' ? 'Send the revised file to HOD again' : 'Send to HOD after upload'}
          </label>
          {resend && (
            <select className="input mt-2 py-1.5" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Send to department">
              {DEPARTMENT_NAMES.map((d) => (
                <option key={d} value={d}>{d} HOD – {hods[d]?.name || 'not assigned'}</option>
              ))}
            </select>
          )}
        </div>
      )}
    </Modal>
  );
}

function CompareModal({ open, onClose, doc, versions }) {
  const [a, b] = [...versions].sort((x, y) => new Date(x.createdAt) - new Date(y.createdAt));
  if (!a || !b) return null;
  const rows = [
    ['Change note', a.changeNote, b.changeNote],
    ['Author', a.authorName, b.authorName],
    ['Uploaded', formatDate(a.createdAt, true), formatDate(b.createdAt, true)],
    ['File', a.fileName, b.fileName],
    ['Size', formatBytes(a.sizeBytes), formatBytes(b.sizeBytes)],
  ];
  return (
    <Modal open={open} onClose={onClose} title={`Compare ${a.version} ↔ ${b.version}`} subtitle={doc.title} width="max-w-6xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-[13px]">
          <thead>
            <tr className="text-left text-[12px] text-subtle">
              <th className="w-28 pb-2 font-medium" />
              <th className="pb-2 font-medium">{a.version}</th>
              <th className="pb-2 font-medium">{b.version}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(([k, x, y]) => (
              <tr key={k}>
                <td className="py-1.5 text-subtle">{k}</td>
                <td className="py-1.5 pr-3 text-fg">{x}</td>
                <td className={`py-1.5 ${x !== y ? 'font-medium text-fg' : 'text-muted'}`}>
                  {x !== y && <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full dot-amber align-middle" />}
                  {y}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {[a, b].map((v) => (
          <div key={v.id}>
            <p className="mb-1.5 text-[12px] font-medium text-muted">{v.version}</p>
            <DocPreview doc={doc} version={v} height={380} />
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[12px] text-subtle">
        <Lock className="h-3 w-3" /> Revision clouds on the sheet mark what changed between versions.
      </p>
    </Modal>
  );
}
