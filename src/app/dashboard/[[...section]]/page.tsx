import { notFound } from 'next/navigation';
import { DashboardView } from '@/components/admin/dashboard-view';
const sections = [
  'overview',
  'analytics',
  'campaigns',
  'sponsors',
  'content',
  'games',
  'vouchers',
  'stores',
  'reports',
  'settings',
  'presentation',
];
export default async function Dashboard({ params }: { params: Promise<{ section?: string[] }> }) {
  const [section = 'overview', id, extra] = (await params).section ?? [];
  if (!sections.includes(section) || extra || (id && !['campaigns', 'stores'].includes(section)))
    notFound();
  return <DashboardView key={section + '/' + (id ?? '')} section={section} id={id} />;
}
