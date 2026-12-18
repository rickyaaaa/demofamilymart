'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bell,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  FileImage,
  FileText,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  Presentation,
  Settings,
  Store,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { Dialog } from 'radix-ui';
import { Badge, Brand } from '@/components/ui/shared';
import { Button } from '@/components/ui/button';
import { request } from '@/lib/client';
import { ThemeChoice, ThemeScope, ThemeToggle } from '@/components/theme';
import type { Profile, Store as StoreType } from '@/lib/model';

const nav = [
  { title: 'Overview', slug: '', icon: LayoutDashboard },
  { title: 'User analytics', slug: 'analytics', icon: ChartNoAxesCombined },
  { title: 'Campaigns', slug: 'campaigns', icon: Megaphone },
  { title: 'Sponsors', slug: 'sponsors', icon: Users },
  { title: 'Content management', slug: 'content', icon: FileImage },
  { title: 'Game management', slug: 'games', icon: Gamepad2 },
  { title: 'Vouchers', slug: 'vouchers', icon: Ticket },
  { title: 'Store locations', slug: 'stores', icon: Store },
  { title: 'Reports', slug: 'reports', icon: FileText },
  { title: 'Settings', slug: 'settings', icon: Settings },
];
type Context = { user: Profile; stores: StoreType[]; hosted: boolean; origin: string };
const AdminContext = createContext<Context | null>(null);
export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) throw new Error('Missing admin workspace');
  return context;
}

export function Shell({ user, stores, hosted, origin, children }: Context & { children: ReactNode }) {
  const path = usePathname();
  // /dashboard and /dashboard/overview are the same page.
  const slug = (path.split('/')[2] ?? '').replace(/^overview$/, '');
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState<'notification' | 'profile' | null>(null);
  const [busy, setBusy] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const name = nav.find((item) => item.slug === slug)?.title ?? 'Presentation mode';
  useEffect(() => {
    setDrawer(false);
    setMenu(null);
  }, [path]);
  const links = (compact = false) => (
    <>
      <div className="nav-group-label">{compact ? '' : 'Workspace'}</div>
      <nav aria-label="Workspace navigation">
        {nav
          .filter((item) => user.role !== 'Viewer' || ['', 'analytics', 'reports'].includes(item.slug))
          .map(({ title, slug: item, icon: Icon }) => (
            <Link
              key={item}
              className={'nav-link ' + (slug === item ? 'nav-active' : '')}
              aria-current={slug === item ? 'page' : undefined}
              title={compact ? title : undefined}
              href={'/dashboard' + (item ? '/' + item : '')}
            >
              <Icon size={18} />
              {!compact && title}
            </Link>
          ))}
      </nav>
      {user.role !== 'Viewer' && (
        <>
          <div className="nav-group-label">{compact ? '' : 'Demo'}</div>
          <nav aria-label="Demo navigation">
            <Link
              className={'nav-link ' + (slug === 'presentation' ? 'nav-active' : '')}
              href="/dashboard/presentation"
              title={compact ? 'Presentation mode' : undefined}
            >
              <Presentation size={18} />
              {!compact && 'Presentation mode'}
            </Link>
          </nav>
        </>
      )}
    </>
  );
  async function signOut() {
    setBusy(true);
    setSignOutError('');
    try {
      await request('/api/logout', {});
      router.replace('/login');
      router.refresh();
    } catch (e) {
      setSignOutError(e instanceof Error ? e.message : 'Sign out failed.');
      setBusy(false);
    }
  }
  return (
    <ThemeScope>
      <AdminContext.Provider value={{ user, stores, hosted, origin }}>
        <div className={'admin-shell ' + (collapsed ? 'sidebar-collapsed' : '')}>
          <aside className="sidebar">
            <div className="sidebar-brand">
              <Brand compact={collapsed} />
            </div>
            <div className="sidebar-navigation">{links(collapsed)}</div>
            <div className="sidebar-end">
              {!collapsed && (
                <div className="sidebar-env">
                  <strong>Demo workspace</strong>
                  <small>{hosted ? 'MySQL environment' : 'Local environment'}</small>
                </div>
              )}
              <button
                className="collapse-control"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => setCollapsed(!collapsed)}
              >
                {collapsed ? (
                  <ChevronRight size={17} />
                ) : (
                  <>
                    <PanelLeftClose size={17} />
                    <span>Collapse sidebar</span>
                  </>
                )}
              </button>
            </div>
          </aside>
          <div className="admin-main">
            <header className="admin-top">
              <div className="breadcrumb">
                <Button
                  size="icon"
                  variant="ghost"
                  className="mobile-menu"
                  onClick={() => setDrawer(true)}
                  aria-label="Open navigation"
                >
                  <Menu size={22} />
                </Button>
                <Link href="/">Workspace</Link>
                <ChevronRight size={13} />
                <strong>{name}</strong>
              </div>
              <div className="top-actions">
                <ThemeToggle />
                <div className="top-popover">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Notifications"
                    aria-expanded={menu === 'notification'}
                    onClick={() => setMenu(menu === 'notification' ? null : 'notification')}
                  >
                    <Bell size={19} />
                  </Button>
                  {menu === 'notification' && (
                    <div className="top-menu">
                      <strong>Notifications</strong>
                      <p>Activity appears in the live feed as customers interact with the portal.</p>
                      <Link
                        href={
                          user.role === 'Viewer' ? '/dashboard/analytics' : '/dashboard/presentation'
                        }
                      >
                        {user.role === 'Viewer' ? 'Open user analytics' : 'Open live presentation'}{' '}
                        <ChevronRight size={15} />
                      </Link>
                    </div>
                  )}
                </div>
                <span className="top-divider" />
                <div className="top-popover">
                  <button
                    className="top-profile"
                    aria-label="Account menu"
                    aria-expanded={menu === 'profile'}
                    onClick={() => setMenu(menu === 'profile' ? null : 'profile')}
                  >
                    <span className="avatar">
                      {user.name
                        .split(' ')
                        .map((s) => s[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <span>
                      <strong>{user.name}</strong>
                      <small>{user.role}</small>
                    </span>
                    <ChevronDown size={16} />
                  </button>
                  {menu === 'profile' && (
                    <div className="top-menu">
                      <strong>{user.name}</strong>
                      <p>{user.email}</p>
                      <ThemeChoice />
                      {user.role !== 'Viewer' && (
                        <Link href="/dashboard/settings">
                          <Settings size={16} /> Workspace settings
                        </Link>
                      )}
                      <button onClick={signOut} disabled={busy}>
                        <LogOut size={16} />
                        {busy ? 'Signing out…' : 'Sign out'}
                      </button>
                      {signOutError && <p role="alert">{signOutError}</p>}
                    </div>
                  )}
                </div>
              </div>
            </header>
            <main className="admin-content">{children}</main>
          </div>
        </div>
        <Dialog.Root open={drawer} onOpenChange={setDrawer}>
          <Dialog.Portal>
            <Dialog.Overlay className="dialog-overlay" />
            <Dialog.Content className="mobile-drawer" aria-describedby={undefined}>
              <Dialog.Title className="sr-only">Navigation</Dialog.Title>
              <div className="drawer-heading">
                <Brand />
                <Dialog.Close aria-label="Close navigation">
                  <X size={21} />
                </Dialog.Close>
              </div>
              {links()}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </AdminContext.Provider>
    </ThemeScope>
  );
}
