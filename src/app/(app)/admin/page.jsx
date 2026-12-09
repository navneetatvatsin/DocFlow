import { redirect } from 'next/navigation';
import { requireUser, getAdminData } from '@/lib/docflow/server';
import AdminPanel from '@/components/df/AdminPanel';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function AdminPage({ searchParams }) {
  const user = await requireUser();
  if (user.role !== 'ADMIN') redirect('/');
  const params = await searchParams;
  const data = await getAdminData();
  return <AdminPanel {...data} initialTab={params?.tab || 'workflows'} />;
}
