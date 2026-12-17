import { requireUser, loadDocs, loadPermissions, accessFor, getProjects } from '@/lib/docflow/server';
import Repository from '@/components/df/Repository';

export const dynamic = 'force-dynamic';

export default async function DocumentsPage({ searchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const [docs, perms, projects] = await Promise.all([loadDocs(), loadPermissions(), getProjects()]);
  const access = Object.fromEntries(docs.map((d) => [d.id, accessFor(user, d, perms)]));
  return (
    <Repository
      docs={docs}
      access={access}
      projects={projects.map((p) => ({ id: p.id, code: p.code, name: p.name }))}
      initial={{
        q: params?.q || '',
        status: params?.status || 'ALL',
        project: params?.project || null,
      }}
      viewer={{ id: user.id, role: user.role, department: user.department }}
      canCreate={user.role !== 'ADMIN'}
    />
  );
}
