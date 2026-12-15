import { hosted } from '@/lib/database';
import { AuthForm } from '@/components/auth-form';
export default async function Reset({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; invalid?: string }>;
}) {
  const query = await searchParams;
  return (
    <AuthForm
      mode="reset"
      local={!hosted}
      token={query.token}
      invalid={!query.token || query.invalid === '1'}
    />
  );
}
