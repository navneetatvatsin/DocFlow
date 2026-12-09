import { redirect } from 'next/navigation';
import { getUser } from '@/lib/docflow/server';
import LoginScreen from '@/components/df/LoginScreen';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await getUser()) redirect('/');
  return <LoginScreen />;
}
