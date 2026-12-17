import { requireUser, loadDocs, loadPermissions, accessFor, getProjects } from '@/lib/docflow/server';
import Repository from '@/components/df/Repository';

export const dynamic = 'force-dynamic';

export default async function MyDocumentsPage({ searchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const [docs, perms, projects] = await Promise.all([loadDocs(), loadPermissions(), getProjects()]);
  const hodDept = user.role === 'HOD' ? user.department : null;
  const mine = docs.filter((d) => d.uploadedById === user.id || (hodDept && d.route?.[0]?.department === hodDept));
  const access = Object.fromEntries(mine.map((d) => [d.id, accessFor(user, d, perms)]));
  return (
    <Repository
      docs={mine}
      access={access}
      projects={projects.map((p) => ({ id: p.id, code: p.code, name: p.name }))}
      initial={{ q: params?.q || '', status: params?.status || 'ALL', project: null }}
      viewer={{ id: user.id, role: user.role, department: user.department }}
      canCreate
      mineId={user.id}
      hodDept={hodDept}
    />
  );
}
