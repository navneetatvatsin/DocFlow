import { redirect } from 'next/navigation';
import { requireUser, getProjects, loadHods } from '@/lib/docflow/server';
import NewDocumentForm from '@/components/df/NewDocumentForm';

export const dynamic = 'force-dynamic';

export default async function NewDocumentPage({ searchParams }) {
  const user = await requireUser();
  if (user.role === 'ADMIN') redirect('/documents');
  const params = await searchParams;
  const [projects, hods] = await Promise.all([getProjects(), loadHods()]);
  const type = ['DESIGN_DRAWING', 'MATERIAL_REQUISITION'].includes(params?.type) ? params.type : 'GENERAL';
  return (
    <NewDocumentForm
      user={{ name: user.name, department: user.department }}
      projects={projects.map((p) => ({ id: p.id, code: p.code, name: p.name, sites: p.sites }))}
      hods={hods}
      initialType={type}
    />
  );
}
