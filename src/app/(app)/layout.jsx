import AppShell from '@/components/df/AppShell';
import { requireUser, getShellData } from '@/lib/docflow/server';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }) {
  const user = await requireUser();
  const shell = await getShellData(user);
  return (
    <AppShell user={user} shell={shell}>
      {children}
    </AppShell>
  );
}
