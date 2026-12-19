import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { AuthLayout } from '@/components/auth-layout';
import { demoAdminLoginAlias, profile } from '@/lib/auth';
import { hosted } from '@/lib/database';

export default async function Login() {
  if (await profile()) redirect('/dashboard');

  return (
    <AuthLayout>
      <AuthForm local={!hosted} allowUsername={Boolean(demoAdminLoginAlias())} />
    </AuthLayout>
  );
}
