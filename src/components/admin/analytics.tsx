'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  CirclePlay,
  ClipboardCheck,
  Download,
  ExternalLink,
  Eye,
  Gamepad2,
  Gift,
  LogOut,
  MapPin,
  Radio,
  Smartphone,
  Store,
  Ticket,
  Wifi,
  type LucideIcon,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Empty, ErrorState, Loading, Title } from '@/components/ui/shared';
import { Button } from '@/components/ui/button';
import type { Overview } from '@/lib/overview';
import type { EventType } from '@/lib/model';
import { useTheme } from '@/components/theme';
import { useAdmin } from './shell';
import { defaults, useAnalytics, type Filters } from './live';
export const format = (value: number) => new Intl.NumberFormat('en-US').format(value);
const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en', { timeZone: 'Asia/Jakarta', month: 'short', day: 'numeric' }).format(
    new Date(date),
  );
const palettes = {
  light: {
    series: ['#0074c8', '#009b55', '#209c9f', '#df9b3d'],
    grid: '#e8edf1',
    label: '#5a6c7d',
    tooltip: { backgroundColor: '#ffffff', borderColor: '#e3e8ed', color: '#14283b' },
  },
  dark: {
    series: ['#4aa3e8', '#3cc287', '#3bb8bb', '#e8a64a'],
    grid: '#243039',
    label: '#8f9daa',
    tooltip: { backgroundColor: '#1b2228', borderColor: '#35424d', color: '#e6ecf1' },
  },
};
function useChartPalette() {
  return palettes[useTheme().theme];
}
const eventIcons: Record<EventType, LucideIcon> = {
  portal_opened: Smartphone,
  consent_submitted: ClipboardCheck,
  wifi_connection_simulated: Wifi,
  campaign_impression: Eye,
  video_started: CirclePlay,
  video_completed: CirclePlay,
  game_started: Gamepad2,
  game_completed: Gamepad2,
  social_link_clicked: ExternalLink,
  voucher_claimed: Gift,
  voucher_redeemed: Ticket,
  session_ended: LogOut,
};
export function FilterBar({
  filters,
  setFilters,
}: {
  filters: Filters;
  setFilters: (filters: Filters) => void;
}) {
  const { stores } = useAdmin();
  return (
    <div className="filter-bar">
      <label className="filter-select">
        <CalendarDays size={16} />
        <select
          aria-label="Date range"
          value={filters.days}
          onChange={(e) => setFilters({ ...filters, days: Number(e.target.value) })}
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
        <ChevronDown size={13} />
      </label>
      <label className="filter-select location-select">
        <MapPin size={16} />
        <select
          aria-label="Store filter"
          value={filters.store}
          onChange={(e) => setFilters({ ...filters, store: e.target.value })}
        >
          <option value="">All stores</option>
          {stores.map((store) => (
            <option key={store.id} value={store.id}>
              {store.name}
            </option>
          ))}
        </select>
        <ChevronDown size={13} />
      </label>
    </div>
  );
}
function Panel({
  title,
  description,
  action,
  children,
  className = '',
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={'panel ' + className}>
      <header className="panel-header">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}
function Legend({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="legend-item">
      <i style={{ backgroundColor: color }} />
      {children}
    </span>
  );
}
export function Feed({
  value,
  connection,
  showStatus = true,
}: {
  value: Overview;
  connection: string;
  showStatus?: boolean;
}) {
  return (
    <Panel
      title="Live activity"
      description="Events from the current demonstration"
      action={
        showStatus && (
          <Badge
            tone={connection.includes('sync') || connection.includes('connected') ? 'green' : 'neutral'}
          >
            {connection}
          </Badge>
        )
      }
    >
      {value.feed.length === 0 ? (
        <Empty title="Waiting for demo activity">Open a store portal to see events appear here.</Empty>
      ) : (
        <ul className="activity-list">
          {value.feed.map((event) => {
            const Icon = eventIcons[event.type as EventType] ?? Activity;
            return (
              <li key={event.id}>
                <span className={'feed-icon ' + (event.type === 'voucher_redeemed' ? 'feed-green' : '')}>
                  <Icon size={16} />
                </span>
                <div>
                  <strong>{event.label}</strong>
                  <small>
                    {event.store}
                    {event.campaign ? ' · ' + event.campaign : ''}
                  </small>
                </div>
                <time dateTime={event.at}>
                  {new Date(event.at).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    timeZone: 'Asia/Jakarta',
                  })}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
function CampaignTable({ value }: { value: Overview }) {
  return (
    <Panel
      title="Campaign performance"
      description="Ranked by sponsored impressions"
      action={
        <Link href="/dashboard/campaigns" className="inline-link">
          View campaigns <ArrowRight size={14} />
        </Link>
      }
    >
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Campaign</th>
              <th>Impressions</th>
              <th>Engaged</th>
              <th>Rate</th>
            </tr>
          </thead>
          <tbody>
            {value.campaigns.slice(0, 5).map((c) => (
              <tr key={c.id}>
                <td>
                  <Link className="table-link" href={'/dashboard/campaigns/' + c.id}>
                    <span>
                      {c.name}
                      <small>{c.status}</small>
                    </span>
                  </Link>
                </td>
                <td>{format(c.impressions)}</td>
                <td>{format(c.engagement)}</td>
                <td>
                  <span className="table-rate">{c.rate}%</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!value.campaigns.length && <Empty title="No campaigns" />}
    </Panel>
  );
}
function Funnel({ value }: { value: Overview }) {
  const max = Math.max(...value.funnel.map((step) => step.value), 1);
  return (
    <Panel title="Customer conversion" description="From WiFi access through voucher redemption">
      <div className="funnel">
        {value.funnel.map((step, index) => (
          <div key={step.name}>
            <div>
              <strong>{step.name}</strong>
              <span>{format(step.value)}</span>
            </div>
            <div className="funnel-track">
              <span
                style={{
                  width: (step.value / max) * 100 + '%',
                  backgroundColor:
                    index === value.funnel.length - 1 ? 'var(--brand-green)' : 'var(--brand-blue)',
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
function Trend({ value }: { value: Overview }) {
  const palette = useChartPalette();
  const chartColors = palette.series;
  return (
    <Panel
      title="WiFi users trend"
      description={
        value.historical
          ? 'Daily unique users and first-time connections for completed days'
          : 'Daily unique users and first-time live connections'
      }
      action={
        <div className="chart-legend">
          <Legend color={chartColors[0]}>Total users</Legend>
          <Legend color={chartColors[1]}>New users</Legend>
        </div>
      }
    >
      {value.trend.some((row) => row.users > 0) ? (
        <div className="line-chart" aria-label="Daily WiFi user trend">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={value.trend} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={palette.grid} vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tickMargin={12}
                minTickGap={28}
                tick={{ fontSize: 12, fill: palette.label }}
              />
              <YAxis
                width={46}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={{ fontSize: 12, fill: palette.label }}
                tickFormatter={(n) => (n >= 1000 ? n / 1000 + 'k' : String(n))}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{ ...palette.tooltip, borderRadius: 10, fontSize: 12 }}
                labelStyle={{ color: palette.tooltip.color, fontWeight: 600 }}
                cursor={{ stroke: palette.grid }}
              />
              <Area
                type="monotone"
                dataKey="users"
                name="Total users"
                stroke={chartColors[0]}
                fill={chartColors[0]}
                fillOpacity={0.08}
                strokeWidth={2.5}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="newUsers"
                name="New users"
                stroke={chartColors[1]}
                fillOpacity={0}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <Empty title="No WiFi activity in this view">
          Try a wider date range or open a customer portal.
        </Empty>
      )}
    </Panel>
  );
}
function Access({ value }: { value: Overview }) {
  const palette = useChartPalette();
  const chartColors = palette.series;
  const entries = value.access.filter((entry) => entry.value > 0);
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  return (
    <Panel title="Access methods" description="How customers reached the portal">
      {total ? (
        <div className="access-body">
          <div className="donut" aria-label="Access method distribution">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={entries}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="73%"
                  outerRadius="92%"
                  paddingAngle={2}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {entries.map((entry, index) => (
                    <Cell key={entry.name} fill={chartColors[index]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ ...palette.tooltip, borderRadius: 10, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <strong>{format(total)}</strong>
              <span>Connections</span>
            </div>
          </div>
          <div className="donut-legend">
            {entries.map((entry, index) => (
              <div key={entry.name}>
                <Legend color={chartColors[index]}>{entry.name}</Legend>
                <strong>{Math.round((entry.value / total) * 100)}%</strong>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Empty title="No access events" />
      )}
    </Panel>
  );
}
function Metrics({ value }: { value: Overview }) {
  const trend = value.previousUsers
    ? Math.round(((value.users - value.previousUsers) / value.previousUsers) * 100)
    : null;
  const primary = [
    { label: 'Total WiFi users', value: format(value.users), hint: 'Unique visitors', trend },
    { label: 'Ad impressions', value: format(value.impressions), hint: 'Sponsored content viewed' },
    { label: 'Vouchers claimed', value: format(value.claimed), hint: 'Rewards issued' },
    {
      label: 'Vouchers redeemed',
      value: format(value.redeemed),
      hint: value.redemptionRate + '% of claimed vouchers',
    },
  ];
  const secondary = [
    { label: 'New connections', value: format(value.newUsers), hint: 'First-time visitors' },
    {
      label: 'Avg. session duration',
      value: Math.floor(value.seconds / 60) + 'm ' + (value.seconds % 60) + 's',
      hint: 'Completed sessions',
    },
    { label: 'Campaign engagement', value: format(value.engagement), hint: 'Games completed' },
    { label: 'Live active sessions', value: format(value.active), hint: 'Connected in last 30 minutes' },
  ];
  return (
    <>
      <div className="metrics">
        {primary.map(({ label, value: metric, hint, trend }) => (
          <article className="metric" key={label}>
            <div>{label}</div>
            <strong>{metric}</strong>
            <small>
              {trend !== undefined && trend !== null && (
                <span className={trend < 0 ? 'trend-down' : 'trend-up'}>
                  {trend < 0 ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
                  {Math.abs(trend)}%
                </span>
              )}
              {trend !== undefined && trend !== null ? 'vs previous period' : hint}
            </small>
          </article>
        ))}
      </div>
      <section className="panel metric-strip" aria-label="More WiFi metrics">
        {secondary.map(({ label, value: metric, hint }) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{metric}</strong>
            <small>{hint}</small>
          </div>
        ))}
      </section>
    </>
  );
}
function exportCsv(value: Overview) {
  const render = (input: unknown) => {
    const text = String(input);
    return '"' + (/^[=+\-@\t\r]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
  };
  const lines = [
    ['Date', 'WiFi Users', 'New Users', 'Impressions'],
    ...value.trend.map((row) => [row.date, row.users, row.newUsers, row.impressions]),
    [],
    ['Campaign', 'Status', 'Impressions', 'Engaged', 'Engagement rate'],
    ...value.campaigns.map((c) => [c.name, c.status, c.impressions, c.engagement, c.rate]),
    [],
    ['Store', 'Connections', 'Redemptions'],
    ...value.stores.map((s) => [s.name, s.users, s.redeemed]),
  ];
  const url = URL.createObjectURL(
    new Blob([lines.map((line) => line.map(render).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'familymart-report-' + value.to + '.csv';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Analytics({ mode = 'overview' }: { mode?: string }) {
  const [filters, setFilters] = useState<Filters>(defaults);
  const { value, error, connection, loading } = useAnalytics(filters);
  const { hosted, user } = useAdmin();
  return (
    <>
      <Title
        title={mode === 'reports' ? 'Reports' : mode === 'analytics' ? 'User analytics' : 'Overview'}
        description={
          mode === 'reports'
            ? 'Review and export store, campaign, and WiFi performance.'
            : mode === 'analytics'
              ? 'Understand how customers discover and use in-store WiFi.'
              : 'Track WiFi engagement, sponsor campaigns, and store performance.'
        }
      >
        <FilterBar filters={filters} setFilters={setFilters} />
        {mode === 'reports' ? (
          <Button disabled={!value} onClick={() => value && exportCsv(value)}>
            <Download size={16} /> Export CSV
          </Button>
        ) : (
          user.role !== 'Viewer' && (
            <Button asChild>
              <Link href="/dashboard/presentation">
                <Radio size={16} /> Present live
              </Link>
            </Button>
          )
        )}
      </Title>
      <div className="workspace-status">
        <div>
          <Badge tone="green">{connection}</Badge>
          <span>
            {filters.live ? 'Live demonstration events' : 'Synthetic history + live demonstration'}
          </span>
          {value && (
            <span className="updated-label">
              Updated{' '}
              {new Date(value.updated).toLocaleTimeString('en-GB', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                timeZone: 'Asia/Jakarta',
              })}{' '}
              WIB
            </span>
          )}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={filters.live}
            onChange={(e) => setFilters({ ...filters, live: e.target.checked })}
          />{' '}
          Live events only
        </label>
      </div>
      {error && <ErrorState message={error} />}
      {!value && loading && (
        <div className="dashboard-skeleton" role="status" aria-label="Loading analytics">
          <div />
          <div />
          <div />
        </div>
      )}
      {value && (
        <>
          <Metrics value={value} />
          <div className="overview-grid">
            <Trend value={value} />
            <Access value={value} />
          </div>
          <div className="overview-grid secondary-grid">
            <CampaignTable value={value} />
            <Funnel value={value} />
          </div>
          <div className="overview-grid secondary-grid">
            <Panel
              title="Store performance"
              description="Illustrative store locations"
              action={
                <Link className="inline-link" href="/dashboard/stores">
                  View stores <ArrowRight size={14} />
                </Link>
              }
            >
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Store</th>
                      <th>Connections</th>
                      <th>Redemptions</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {value.stores.slice(0, mode === 'overview' ? 6 : 12).map((store) => (
                      <tr key={store.id}>
                        <td>
                          <Link className="table-link" href={'/dashboard/stores/' + store.id}>
                            <Store size={16} />
                            {store.name}
                          </Link>
                        </td>
                        <td>{format(store.users)}</td>
                        <td>{format(store.redeemed)}</td>
                        <td>
                          <Badge>{store.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            <Feed value={value} connection={connection} showStatus={false} />
          </div>
          <div className="overview-grid secondary-grid">
            <Panel title="Sponsor performance" description="Illustrative brands and campaign packages">
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Sponsor</th>
                      <th>Package</th>
                      <th>Impressions</th>
                      <th>Engaged</th>
                    </tr>
                  </thead>
                  <tbody>
                    {value.sponsors.map((s) => (
                      <tr key={s.id}>
                        <td>{s.name}</td>
                        <td>{s.plan}</td>
                        <td>{format(s.impressions)}</td>
                        <td>{format(s.engagement)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            <Panel
              title="New vs. returning visitors"
              description="Unique visitors in the selected period"
            >
              <div className="stat-breakdown">
                <span>
                  New visitors<strong>{format(value.newUsers)}</strong>
                </span>
                <span>
                  Returning visitors<strong>{format(value.returning)}</strong>
                </span>
                <span>
                  Voucher redemption rate
                  <strong>{value.redemptionRate}%</strong>
                </span>
              </div>
            </Panel>
          </div>
          <p className="data-footnote">
            {shortDate(value.from)} to {shortDate(value.to)} ·{' '}
            {hosted ? 'MySQL workspace' : 'Shared local demo server'} · All customer and commercial data
            are for demonstration.
          </p>
        </>
      )}
    </>
  );
}
