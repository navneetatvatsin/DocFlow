import Link from 'next/link';
import { AlertTriangle, CheckCircle2, CornerUpLeft, FileEdit, KeyRound, ArrowRight } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { requireUser, loadDocs, inboxFor } from '@/lib/docflow/server';
import { formatDuration, hoursBetween, isOverdue } from '@/lib/docflow/workflow';
import { DeptTag, EmptyState, PageHeader, StatusBadge, TypeTag, timeAgo } from '@/components/df/ui';

export const dynamic = 'force-dynamic';

function SlaText({ doc, now }) {
  if (!doc.dueAt) return null;
  const left = (new Date(doc.dueAt).getTime() - now) / 3600000;
  if (left < 0) return <span className="font-medium text-red">Overdue by {formatDuration(-left)}</span>;
  return <span className={left < 12 ? 'text-amber' : 'text-muted'}>Due in {formatDuration(left)}</span>;
}

function Row({ doc, now, note }) {
  const overdue = isOverdue(doc, now);
  return (
    <li>
      <Link
        href={`/documents/${doc.id}`}
        className={`flex flex-col gap-2 border-l-[3px] px-4 py-3 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:gap-4 ${
          overdue ? 'border-l-[rgb(var(--t-red))] bg-[rgb(var(--t-red)/0.04)]' : 'border-l-transparent'
        }`}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-medium text-fg">{doc.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-subtle">
            <span className="font-mono">{doc.docCode}</span>
            <TypeTag type={doc.docType} />
            <span>{doc.projectName}</span>
            <span>· from {doc.uploadedBy}</span>
          </p>
          {note && <p className="mt-1.5 line-clamp-2 rounded bg-[rgb(var(--t-red)/0.07)] px-2 py-1 text-[12.5px] text-fg">{note}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-3 text-[12.5px]">
          <StatusBadge status={doc.status} />
          {['PENDING', 'FORWARDED'].includes(doc.status) && (
            <span className="w-36 text-right">
              <SlaText doc={doc} now={now} />
              <span className="block text-[11.5px] text-subtle">waiting {formatDuration(hoursBetween(doc.heldSince, now))}</span>
            </span>
          )}
          {!['PENDING', 'FORWARDED'].includes(doc.status) && <span className="w-36 text-right text-subtle">{timeAgo(doc.updatedAt)}</span>}
          <ArrowRight className="hidden h-4 w-4 text-subtle sm:block" />
        </div>
      </Link>
    </li>
  );
}

function Section({ icon: Icon, title, tone, docs, now, notes = {}, empty }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className={`flex h-7 w-7 items-center justify-center rounded-md tone-${tone}`}>
          <Icon className="h-4 w-4" />
        </span>
        <h2 className="section-title">{title}</h2>
        <span className="num ml-1 text-[12px] text-subtle">{docs.length}</span>
      </div>
      {docs.length ? (
        <ul className="divide-y divide-line">
          {docs.map((d) => (
            <Row key={d.id} doc={d} now={now} note={notes[d.id]} />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-6 text-[13px] text-subtle">{empty}</p>
      )}
    </section>
  );
}

export default async function InboxPage() {
  const user = await requireUser();
  const now = Date.now();
  const docs = await loadDocs();
  const mine = inboxFor(user, docs).sort((a, b) => new Date(a.dueAt || a.updatedAt) - new Date(b.dueAt || b.updatedAt));

  if (user.role === 'ADMIN') {
    const requests = await prisma.accessRequest.findMany({
      where: { status: 'PENDING' },
      include: { requester: { select: { name: true, department: true } }, document: { select: { docCode: true, title: true, department: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const overdue = docs.filter((d) => isOverdue(d, now));
    return (
      <>
        <PageHeader title="My Inbox" subtitle="Access requests waiting for you, and anything past its SLA across the organisation." />
        <div className="space-y-4">
          <section className="card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-md tone-violet"><KeyRound className="h-4 w-4" /></span>
              <h2 className="section-title">Access requests</h2>
              <span className="num ml-1 text-[12px] text-subtle">{requests.length}</span>
              <Link href="/admin?tab=requests" className="ml-auto text-[12.5px] font-medium text-brand hover:underline">Review in Admin</Link>
            </div>
            {requests.length ? (
              <ul className="divide-y divide-line">
                {requests.map((r) => (
                  <li key={r.id} className="px-4 py-3 text-[13px]">
                    <span className="font-medium text-fg">{r.requester.name}</span> <span className="text-muted">({r.requester.department}) wants to view</span>{' '}
                    <span className="font-mono text-[12px]">{r.document.docCode}</span> <span className="text-muted">· {r.document.department}</span>
                    {r.reason && <p className="mt-0.5 text-[12.5px] text-subtle">“{r.reason}”</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-[13px] text-subtle">No pending requests.</p>
            )}
          </section>
          <Section icon={AlertTriangle} tone="red" title="Overdue across departments" docs={overdue} now={now} empty="Every step is within SLA." />
        </div>
      </>
    );
  }

  if (user.role === 'MEMBER') {
    const returned = mine.filter((d) => d.status === 'RETURNED');
    const drafts = mine.filter((d) => d.status === 'DRAFT');
    const comments = await prisma.comment.findMany({
      where: { documentId: { in: returned.map((d) => d.id) } },
      orderBy: { createdAt: 'desc' },
      include: { author: { select: { name: true } } },
    });
    const notes = {};
    for (const c of comments) if (!notes[c.documentId]) notes[c.documentId] = `${c.author.name}: “${c.body}”`;
    const inFlight = docs.filter((d) => d.uploadedById === user.id && ['PENDING', 'FORWARDED'].includes(d.status));
    return (
      <>
        <PageHeader title="My Inbox" subtitle="Documents that need something from you, and where your submissions are now." />
        <div className="space-y-4">
          <Section icon={CornerUpLeft} tone="red" title="Rejected – needs your attention" docs={returned} notes={notes} now={now} empty="Nothing has been rejected." />
          <Section icon={FileEdit} tone="grey" title="Drafts not yet sent" docs={drafts} now={now} empty="No drafts." />
          <Section icon={CheckCircle2} tone="blue" title="Waiting for HOD approval" docs={inFlight} now={now} empty="Nothing waiting." />
          <Section icon={CheckCircle2} tone="blue" title="Shared with you (view only)" docs={docs.filter((d) => (d.meta?.sharedUsers || []).includes(user.id))} now={now} empty="Nothing shared with you yet." />
          <Section icon={CheckCircle2} tone="green" title="Approved" docs={docs.filter((d) => d.uploadedById === user.id && d.status === 'FINALISED').slice(0, 8)} now={now} empty="Nothing approved yet." />
        </div>
      </>
    );
  }

  // HOD
  const sharedHod = docs.filter((d) => (d.meta?.sharedUsers || []).includes(user.id));
  const overdue = mine.filter((d) => isOverdue(d, now));
  const onTime = mine.filter((d) => !isOverdue(d, now));
  return (
    <>
      <PageHeader
        title="My Inbox"
        subtitle={`Documents sent to you as ${user.department} HOD. Decide within 48 hours; overdue items are flagged red.`}
        eyebrow={<DeptTag name={user.department} />}
      />
      {mine.length === 0 ? (
        <div className="card">
          <EmptyState icon={CheckCircle2} title="You're all caught up" body="Nothing is waiting for your decision." />
        </div>
      ) : (
        <div className="space-y-4">
          <Section icon={AlertTriangle} tone="red" title="Overdue" docs={overdue} now={now} empty="Nothing overdue. Nice." />
          <Section icon={CheckCircle2} tone="amber" title="Within 48 hours" docs={onTime} now={now} empty="No other items." />
        </div>
      )}
      {sharedHod.length > 0 && (
        <div className="mt-4">
          <Section icon={CheckCircle2} tone="blue" title="Shared with you (view only)" docs={sharedHod} now={now} empty="" />
        </div>
      )}
    </>
  );
}
