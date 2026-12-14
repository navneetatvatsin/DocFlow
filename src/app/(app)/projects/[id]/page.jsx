import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, MapPin } from 'lucide-react';
import { requireUser, getProjects, loadDocs, loadPermissions, accessFor } from '@/lib/docflow/server';
import { STATUS, STATUS_KEYS, ROLE_LABEL } from '@/lib/docflow/constants';
import { Avatar, DeptTag, PageHeader, formatDate } from '@/components/df/ui';
import DocList from '@/components/df/DocList';
import { ProjectAdminActions } from '@/components/df/ProjectAdmin';

export const dynamic = 'force-dynamic';

export default async function ProjectPage({ params }) {
  const user = await requireUser();
  const { id } = await params;
  const [projects, perms] = await Promise.all([getProjects(), loadPermissions()]);
  const p = projects.find((x) => x.id === id);
  if (!p) notFound();
  const docs = await loadDocs({ projectId: id });
  const access = Object.fromEntries(docs.map((d) => [d.id, accessFor(user, d, perms)]));
  const counts = Object.fromEntries(STATUS_KEYS.map((k) => [k, docs.filter((d) => d.status === k).length]));

  return (
    <div className="animate-fade-in">
      <nav className="mb-3 flex items-center gap-1 text-[12.5px] text-muted">
        <Link href="/projects" className="hover:text-fg">Projects</Link>
        <ChevronRight className="h-3 w-3 text-subtle" />
        <span className="text-fg">{p.code}</span>
      </nav>
      <PageHeader title={p.name} subtitle={`${p.client} · ${p.location}`} actions={<>{user.role === 'ADMIN' && <ProjectAdminActions project={p} />}<Link href={`/documents?project=${p.id}`} className="btn-secondary">Open in repository</Link></>} />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card p-4 lg:col-span-2">
          <h2 className="section-title">Overview</h2>
          {p.description && <p className="mt-2 text-[13px] text-muted">{p.description}</p>}
          <div className="mt-4 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
            <div><p className="text-subtle">Contract value</p><p className="num text-fg">{p.value || '—'}</p></div>
            <div><p className="text-subtle">Start</p><p className="text-fg">{formatDate(p.startDate)}</p></div>
            <div><p className="text-subtle">Target</p><p className="text-fg">{formatDate(p.endDate)}</p></div>
            <div><p className="text-subtle">Progress</p><p className="num text-fg">{p.progress}%</p></div>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-brand" style={{ width: `${p.progress}%` }} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {STATUS_KEYS.map((k) => (
              <span key={k} className={`chip tone-${STATUS[k].tone}`}>{STATUS[k].label} <span className="num">{counts[k]}</span></span>
            ))}
          </div>
        </section>
        <section className="card p-4">
          <h2 className="section-title">Sites</h2>
          <ul className="mt-2 space-y-2.5">
            {p.sites.map((s) => (
              <li key={s.id} className="flex items-start gap-2 text-[13px]">
                <MapPin className="mt-0.5 h-4 w-4 text-subtle" />
                <span>
                  <span className="block text-fg">{s.name}</span>
                  <span className="block text-[12px] text-subtle">{[s.city, s.state].filter(Boolean).join(', ')} · {s.kind === 'HEAD_OFFICE' || s.kind === 'HO' ? 'Head office' : 'Site'}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card mt-4 p-4">
        <h2 className="section-title">Team ({p.members.length})</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {p.members.map((m) => (
            <li key={m.id} className="flex items-center gap-2.5">
              <Avatar name={m.name} size={30} />
              <div className="min-w-0">
                <p className="truncate text-[13px] text-fg">{m.name} <span className="text-[11.5px] text-subtle">· {ROLE_LABEL[m.role] || m.role}</span></p>
                <DeptTag name={m.department} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4">
        <h2 className="section-title mb-2">Documents ({docs.length})</h2>
        <DocList docs={docs} access={access} />
      </section>
    </div>
  );
}
