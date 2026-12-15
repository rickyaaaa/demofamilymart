import { redirect } from 'next/navigation';
import { demoAdminLoginAlias, profile } from '@/lib/auth';
import { hosted } from '@/lib/database';
import { AuthForm } from '@/components/auth-form';
export default async function Login() {
  if (await profile()) redirect('/dashboard');
  return <AuthForm local={!hosted} allowUsername={Boolean(demoAdminLoginAlias())} />;
}
