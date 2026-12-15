import { requireProfile } from '@/lib/auth';
import { snapshot } from '@/lib/database';
import { Cashier } from '@/components/cashier';
export const metadata = { title: 'Cashier redemption' };
export default async function Redeem({
  searchParams,
}: {
  searchParams: Promise<{ store?: string; code?: string }>;
}) {
  const user = await requireProfile();
  const query = await searchParams;
  const { data } = await snapshot();
  return (
    <Cashier
      user={user}
      stores={data.stores.filter((s) => s.status === 'Active')}
      initialStore={query.store}
      initialCode={query.code}
    />
  );
}
