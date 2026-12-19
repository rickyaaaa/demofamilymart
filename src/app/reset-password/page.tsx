import { hosted } from '@/lib/database';
import { AuthForm } from '@/components/auth-form';
import { AuthLayout } from '@/components/auth-layout';
export default async function Reset({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; invalid?: string }>;
}) {
  const query = await searchParams;
  return (
    <AuthLayout>
      <AuthForm
        mode="reset"
        local={!hosted}
        token={query.token}
        invalid={!query.token || query.invalid === '1'}
      />
    </AuthLayout>
  );
}
