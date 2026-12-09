import { redirect } from 'next/navigation';
import { requireUser, getProjects } from '@/lib/docflow/server';
import NewDocumentForm from '@/components/df/NewDocumentForm';

export const dynamic = 'force-dynamic';

export default async function NewDocumentPage({ searchParams }) {
  const user = await requireUser();
  if (user.role === 'ADMIN') redirect('/documents');
  const params = await searchParams;
  const projects = await getProjects();
  return (
    <NewDocumentForm
      user={{ name: user.name, department: user.department }}
      projects={projects.map((p) => ({ id: p.id, code: p.code, name: p.name, sites: p.sites }))}
      initialType={params?.type === 'MATERIAL_REQUISITION' ? 'MATERIAL_REQUISITION' : 'DESIGN_DRAWING'}
    />
  );
}
