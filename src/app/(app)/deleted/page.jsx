import { requireUser, loadDeleted } from '@/lib/docflow/server';
import { TRASH_DAYS } from '@/lib/docflow/constants';
import { PageHeader } from '@/components/df/ui';
import DeletedList from '@/components/df/DeletedList';

export const dynamic = 'force-dynamic';

export default async function DeletedPage() {
  const user = await requireUser();
  const docs = await loadDeleted(user);
  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Recently deleted"
        subtitle={`Deleted documents stay here for ${TRASH_DAYS} days, then they are removed for good. ${
          user.role === 'MEMBER' ? 'Your HOD can restore any of your files.' : 'Restore a file to put it back where it was.'
        }`}
      />
      <DeletedList docs={docs} />
    </div>
  );
}
