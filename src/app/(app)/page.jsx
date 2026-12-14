import Link from 'next/link';
import { ArrowRight, AlertTriangle, Clock3, Send, CheckCircle2, Timer, TrendingUp } from 'lucide-react';
import { requireUser, loadDocs, loadHods, inboxFor, loadActivity, getProjects } from '@/lib/docflow/server';
import { DEPARTMENT_NAMES, IN_FLIGHT, STATUS_KEYS, ROLE_LABEL } from '@/lib/docflow/constants';
import { averageTurnaround, currentHolder, formatDuration, hoursBetween, isOverdue } from '@/lib/docflow/workflow';
import { DeptStatusBars, StatusDonut, StatusLegend } from '@/components/df/charts';
import ActivityFeed from '@/components/df/ActivityFeed';
import DocList from '@/components/df/DocList';
import { DeptTag, EmptyState, PageHeader } from '@/components/df/ui';

export const dynamic = 'force-dynamic';

/** Where a document "sits" right now, for the department chart. */
function sitsWith(d) {
  const holder = currentHolder(d);
  if (holder) return holder;
  if (d.status === 'FINALISED') {
    const lastApproval = [...d.route].reverse().find((s) => s.mode === 'APPROVAL');
    return lastApproval?.department || d.department;
  }
  return d.department;
}

function Kpi({ icon: Icon, label, value, sub, tone = 'blue', href }) {
  const body = (
    <div className="card h-full p-4 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12.5px] font-medium text-muted">{label}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-md tone-${tone}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="num mt-1 text-[26px] font-semibold leading-none tracking-tight text-fg">{value}</p>
      {sub && <p className="mt-2 text-[12px] text-subtle">{sub}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default async function DashboardPage() {
  const user = await requireUser();
  const [docs, hods, activity, projects] = await Promise.all([loadDocs(), loadHods(), loadActivity(12), getProjects()]);
  const now = Date.now();

  const mine = inboxFor(user, docs);
  const inFlight = docs.filter((d) => IN_FLIGHT.includes(d.status));
  const overdue = inFlight.filter((d) => isOverdue(d, now));
  const finalisedWeek = docs.filter((d) => d.status === 'FINALISED' && d.finalisedAt && now - new Date(d.finalisedAt).getTime() < 7 * 864e5);
  const turnaround = averageTurnaround(docs);

  const statusCounts = Object.fromEntries(STATUS_KEYS.map((k) => [k, docs.filter((d) => d.status === k).length]));
  const deptRows = DEPARTMENT_NAMES.map((dept) => {
    const list = docs.filter((d) => sitsWith(d) === dept);
    return { department: dept, total: list.length, counts: Object.fromEntries(STATUS_KEYS.map((k) => [k, list.filter((d) => d.status === k).length])) };
  }).sort((a, b) => b.total - a.total);

  const bottlenecks = DEPARTMENT_NAMES.map((dept) => {
    const held = inFlight.filter((d) => currentHolder(d) === dept);
    const waits = held.map((d) => hoursBetween(d.heldSince, now));
    return {
      department: dept,
      hod: hods[dept]?.name,
      held: held.length,
      overdue: held.filter((d) => isOverdue(d, now)).length,
      avgWait: waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0,
    };
  })
    .filter((b) => b.held > 0)
    .sort((a, b) => b.held - a.held || b.overdue - a.overdue);
  const worst = bottlenecks[0];
  const maxHeld = Math.max(1, ...bottlenecks.map((b) => b.held));

  const firstName = user.name.split(' ')[0];
  const greeting = (() => {
    const h = Number(new Date().toLocaleString('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }));
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  })();

  return (
    <>
      <PageHeader
        title={`${greeting}, ${firstName}`}
        subtitle={
          user.role === 'ADMIN'
            ? 'Organisation-wide view of every document in flight.'
            : `${ROLE_LABEL[user.role]} · ${user.department}. Here's what needs attention today.`
        }
        actions={
          user.role !== 'ADMIN' ? (
            <Link href="/documents/new" className="btn-primary">New document</Link>
          ) : (
            <Link href="/admin" className="btn-secondary">Open admin panel</Link>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          icon={Clock3}
          label="Pending my action"
          value={user.role === 'ADMIN' ? overdue.length : mine.length}
          sub={
            user.role === 'ADMIN'
              ? 'Overdue across all departments'
              : `${mine.filter((d) => isOverdue(d, now)).length} overdue · open inbox`
          }
          tone={mine.some((d) => isOverdue(d, now)) || (user.role === 'ADMIN' && overdue.length) ? 'red' : 'amber'}
          href={user.role === 'ADMIN' ? '/documents?status=overdue' : '/inbox'}
        />
        <Kpi icon={Send} label="Waiting for approval" value={inFlight.length} sub={`${overdue.length} over 48 hours`} tone="blue" href="/documents?status=PENDING" />
        <Kpi icon={CheckCircle2} label="Approved this week" value={finalisedWeek.length} sub={`${statusCounts.FINALISED} approved in total`} tone="green" href="/documents?status=FINALISED" />
        <Kpi icon={Timer} label="Avg approval time" value={formatDuration(turnaround)} sub="Target: within 48 hours" tone="violet" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className="card p-4 sm:p-5 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="section-title">Documents by department</h2>
              <p className="text-[12px] text-subtle">Documents sent to each department, by status</p>
            </div>
            <StatusLegend />
          </div>
          <div className="mt-5">
            <DeptStatusBars rows={deptRows} />
          </div>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="section-title">Status overview</h2>
          <p className="text-[12px] text-subtle">All {docs.length} documents across {projects.length} projects</p>
          <div className="mt-5">
            <StatusDonut counts={statusCounts} />
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className="card p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber" />
            <h2 className="section-title">Bottleneck</h2>
          </div>
          {worst ? (
            <>
              <div className="mt-3 rounded-md border border-[rgb(var(--t-amber)/0.35)] bg-[rgb(var(--t-amber)/0.07)] p-3">
                <p className="text-[12px] text-muted">Holding the most documents</p>
                <p className="mt-0.5 text-[16px] font-semibold text-fg">{worst.department}</p>
                <p className="text-[12.5px] text-muted">
                  {worst.held} waiting on {worst.hod} · {worst.overdue} overdue · avg wait {formatDuration(worst.avgWait)}
                </p>
              </div>
              <ul className="mt-4 space-y-2.5">
                {bottlenecks.map((b) => (
                  <li key={b.department}>
                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                      <DeptTag name={b.department} />
                      <span className="num text-muted">
                        {b.held}
                        {b.overdue > 0 && <span className="ml-1.5 text-red">{b.overdue} late</span>}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className={`h-full rounded-full ${b.overdue ? 'dot-red' : 'dot-amber'}`} style={{ width: `${(b.held / maxHeld) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyState icon={TrendingUp} title="No queues" body="Nothing is waiting on any department." />
          )}
        </section>

        <section className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-5">
            <div>
              <h2 className="section-title">{user.role === 'ADMIN' ? 'Overdue across departments' : 'Awaiting your action'}</h2>
              <p className="text-[12px] text-subtle">Decide within 48 hours of receiving</p>
            </div>
            <Link href={user.role === 'ADMIN' ? '/documents?status=overdue' : '/inbox'} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-brand hover:underline">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {(user.role === 'ADMIN' ? overdue : mine).length ? (
            <div className="[&>.card]:rounded-none [&>.card]:border-0 [&>.card]:shadow-none">
              <DocList docs={(user.role === 'ADMIN' ? overdue : mine).slice(0, 6)} />
            </div>
          ) : (
            <EmptyState icon={CheckCircle2} title="You're all caught up" body="Nothing is waiting on you right now." />
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className="card p-4 sm:p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Projects</h2>
            <Link href="/projects" className="text-[12.5px] font-medium text-brand hover:underline">All projects</Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {projects.map((p) => {
              const pd = docs.filter((d) => d.projectId === p.id);
              return (
                <Link key={p.id} href={`/projects/${p.id}`} className="rounded-md border border-line p-3 transition-colors hover:border-brand/40">
                  <p className="font-mono text-[11px] text-subtle">{p.code}</p>
                  <p className="mt-0.5 line-clamp-1 text-[13.5px] font-medium text-fg">{p.name}</p>
                  <div className="mt-3 flex items-center justify-between text-[12px] text-muted">
                    <span>{p.progress}% complete</span>
                    <span className={p.status === 'At risk' ? 'text-amber' : 'text-green'}>{p.status}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${p.progress}%` }} />
                  </div>
                  <p className="mt-2 text-[11.5px] text-subtle">
                    {pd.length} documents · {pd.filter((d) => IN_FLIGHT.includes(d.status)).length} in flight
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="section-title">Recent activity</h2>
          <div className="mt-4">
            <ActivityFeed items={activity} />
          </div>
        </section>
      </div>
    </>
  );
}
