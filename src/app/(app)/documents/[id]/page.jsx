import { notFound } from 'next/navigation';
import { requireUser, getDocumentPageData } from '@/lib/docflow/server';
import DocumentDetail from '@/components/df/DocumentDetail';
import AccessRestricted from '@/components/df/AccessRestricted';

export const dynamic = 'force-dynamic';

export default async function DocumentPage({ params }) {
  const user = await requireUser();
  const { id } = await params;
  const data = await getDocumentPageData(user, id);
  if (!data) notFound();
  if (data.access === 'NONE') {
    return <AccessRestricted doc={data.doc} hods={data.hods} requestPending={data.requestPending} user={user} />;
  }
  return <DocumentDetail user={user} {...data} />;
}
