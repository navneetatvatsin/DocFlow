import Link from 'next/link';
import { MapPin, Users, FileText } from 'lucide-react';
import { requireUser, getProjects, loadDocs } from '@/lib/docflow/server';
import { PageHeader, formatDate } from '@/components/df/ui';
import { NewProjectButton } from '@/components/df/ProjectAdmin';

export const dynamic = 'force-dynamic';

export default async function ProjectsPage() {
  const user = await requireUser();
  const [projects, docs] = await Promise.all([getProjects(), loadDocs()]);
  return (
    <div className="animate-fade-in">
      <PageHeader title="Projects" subtitle={`${projects.length} projects, each with a head office and sites.`} actions={user.role === 'ADMIN' ? <NewProjectButton /> : null} />
      <div className="grid gap-4 lg:grid-cols-3">
        {projects.map((p) => {
          const pd = docs.filter((d) => d.projectId === p.id);
          const open = pd.filter((d) => ['PENDING', 'FORWARDED'].includes(d.status)).length;
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className="card block p-4 transition-colors hover:border-line-strong">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[12px] text-subtle">{p.code}</span>
                <span className="chip tone-green">{p.status || 'Active'}</span>
              </div>
              <h2 className="mt-1.5 text-[15px] font-semibold text-fg">{p.name}</h2>
              <p className="mt-0.5 text-[12.5px] text-muted">{p.client}</p>
              <div className="mt-4">
                <div className="flex justify-between text-[12px]">
                  <span className="text-subtle">Progress</span>
                  <span className="num text-fg">{p.progress}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${p.progress}%` }} />
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-[12px] text-muted">
                <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {p.sites.length} sites</span>
                <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {p.members.length}</span>
                <span className="flex items-center gap-1"><FileText className="h-3.5 w-3.5" /> {pd.length} · {open} open</span>
              </div>
              {p.endDate && <p className="mt-2 text-[11.5px] text-subtle">Target completion {formatDate(p.endDate)}</p>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
