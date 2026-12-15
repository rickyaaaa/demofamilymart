import { requireProfile, publicOrigin } from '@/lib/auth';
import { hosted, snapshot } from '@/lib/database';
import { Shell } from '@/components/admin/shell';
import { headers } from 'next/headers';
export const dynamic = 'force-dynamic';
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireProfile();
  const { data } = await snapshot();
  const h = await headers();
  const origin = publicOrigin(
    (h.get('x-forwarded-proto') || 'http') + '://' + (h.get('host') || 'localhost:3000'),
  );
  return (
    <Shell user={user} stores={data.stores} hosted={hosted} origin={origin}>
      {children}
    </Shell>
  );
}
