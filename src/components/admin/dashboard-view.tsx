'use client';
import DashboardModules from './modules';
import { Analytics } from './analytics';
import { useAdmin } from './shell';
import { Empty } from '@/components/ui/shared';
export function DashboardView({ section, id }: { section: string; id?: string }) {
  const { user } = useAdmin();
  if (['overview', 'analytics', 'reports'].includes(section)) return <Analytics mode={section} />;
  if (user.role === 'Viewer')
    return (
      <Empty title="Analytics-only account">
        This module is available to administrators and presenters.
      </Empty>
    );
  return <DashboardModules section={section} id={id} />;
}
