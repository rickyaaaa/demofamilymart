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
  Line,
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
import { GameGlyph } from './game-glyph';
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
  limit,
}: {
  value: Overview;
  connection: string;
  showStatus?: boolean;
  limit?: number;
}) {
  const feed = limit ? value.feed.slice(0, limit) : value.feed;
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
      {feed.length === 0 ? (
        <Empty title="Waiting for demo activity">Open a store portal to see events appear here.</Empty>
      ) : (
        <ul className={'activity-list' + (limit ? ' activity-list-fixed' : '')}>
          {feed.map((event) => {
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
function Delta({ current, previous }: { current: number; previous: number }) {
  if (!previous) return null;
  const change = Math.round(((current - previous) / previous) * 1000) / 10;
  const down = change < 0;
  return (
    <span className={'delta ' + (down ? 'delta-down' : 'delta-up')}>
      {down ? <ArrowDownRight size={12} /> : <ArrowUpRight size={12} />}
      {Math.abs(change)}%
    </span>
  );
}
function CampaignTable({ value }: { value: Overview }) {
  const top = value.campaigns[0]?.impressions ?? 0;
  // Campaigns with almost no traffic (test runs) make the ranking and the rate column misleading.
  const ranked = value.campaigns.filter((c) => c.impressions >= top * 0.01);
  const hidden = value.campaigns.length - ranked.length;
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
            {ranked.slice(0, 5).map((c) => (
              <tr key={c.id}>
                <td>
                  <Link className="table-link" href={'/dashboard/campaigns/' + c.id}>
                    <GameGlyph game={c.game} />
                    <span>
                      {c.name}
                      <small>
                        {c.sponsorName}
                        {c.status !== 'Active' ? ' · ' + c.status : ''}
                      </small>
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
      {hidden > 0 && (
        <p className="panel-note">
          {hidden} {hidden === 1 ? 'campaign has' : 'campaigns have'} too little traffic to rank
        </p>
      )}
    </Panel>
  );
}
function Funnel({ value }: { value: Overview }) {
  const max = Math.max(...value.funnel.map((step) => step.value), 1);
  return (
    <Panel title="Customer conversion" description="From WiFi access to voucher redemption">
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
type TipProps = {
  active?: boolean;
  label?: string;
  payload?: { dataKey?: string | number; value?: number }[];
};
function TrendTip({ active, label, payload }: TipProps) {
  if (!active || !payload?.length) return null;
  const get = (key: string) => payload.find((p) => p.dataKey === key)?.value;
  const previous = get('previousUsers');
  return (
    <div className="chart-tip">
      <strong>{format(get('users') ?? 0)}</strong>
      <span>users · {label}</span>
      <span>{format(get('newUsers') ?? 0)} new</span>
      {previous !== undefined && <span>{format(previous)} a period earlier</span>}
    </div>
  );
}
function Trend({ value }: { value: Overview }) {
  const palette = useChartPalette();
  const chartColors = palette.series;
  const hasPrevious = value.trend.some((row) => row.previousUsers);
  return (
    <Panel
      className="trend-panel"
      title="WiFi users trend"
      description={
        value.historical ? 'Daily users for completed days' : 'Daily users from live connections'
      }
      action={
        <div className="chart-legend">
          <Legend color={chartColors[0]}>Total users</Legend>
          <Legend color={chartColors[1]}>New users</Legend>
          {hasPrevious && (
            <span className="legend-item">
              <i className="legend-dash" />
              Previous period
            </span>
          )}
        </div>
      }
    >
      <div className="trend-summary">
        <strong>{format(value.users)}</strong>
        <Delta current={value.users} previous={value.previous.users} />
        <span>
          {value.previous.users
            ? 'vs ' + format(value.previous.users) + ' previous period'
            : 'WiFi users'}
        </span>
      </div>
      {value.trend.some((row) => row.users > 0) ? (
        <div className="line-chart" aria-label="Daily WiFi user trend">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={value.trend} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColors[0]} stopOpacity={0.16} />
                  <stop offset="100%" stopColor={chartColors[0]} stopOpacity={0} />
                </linearGradient>
              </defs>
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
                content={<TrendTip />}
                cursor={{ stroke: palette.label, strokeDasharray: '4 4' }}
              />
              {hasPrevious && (
                <Line
                  type="monotone"
                  dataKey="previousUsers"
                  name="Previous period"
                  stroke={palette.label}
                  strokeOpacity={0.55}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
              )}
              <Area
                type="monotone"
                dataKey="users"
                name="Total users"
                stroke={chartColors[0]}
                fill="url(#trend-fill)"
                strokeWidth={2.5}
                activeDot={{ r: 5, strokeWidth: 3, stroke: palette.tooltip.backgroundColor }}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="newUsers"
                name="New users"
                stroke={chartColors[1]}
                fillOpacity={0}
                strokeWidth={2}
                activeDot={{ r: 4, strokeWidth: 2, stroke: palette.tooltip.backgroundColor }}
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
function LiveCard({ value, canPresent }: { value: Overview; canPresent: boolean }) {
  const latest = value.feed[0];
  return (
    <section className="live-card" aria-label="Live in stores">
      <div className="live-card-head">
        <span>
          <i className="live-dot" />
          Live in stores
        </span>
        {canPresent && (
          <Link href="/dashboard/presentation">
            Present live <ArrowRight size={14} />
          </Link>
        )}
      </div>
      <strong>{format(value.today)}</strong>
      <p>Connections today · {format(value.active)} active in the last 30 minutes</p>
      {latest && (
        <div className="live-card-latest">
          <span>{latest.label}</span>
          <small>
            {latest.store} ·{' '}
            {new Date(latest.at).toLocaleTimeString('en-GB', {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'Asia/Jakarta',
            })}
          </small>
        </div>
      )}
    </section>
  );
}
function AccessMix({ value }: { value: Overview }) {
  const palette = useChartPalette();
  const entries = value.access.filter((entry) => entry.value > 0);
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  return (
    <Panel title="Access methods" description="How customers reached the portal">
      {total ? (
        <div className="mix">
          <div className="mix-bar" role="img" aria-label="Access method share">
            {entries.map((entry, index) => (
              <span
                key={entry.name}
                style={{ flexGrow: entry.value, backgroundColor: palette.series[index] }}
              />
            ))}
          </div>
          <div className="mix-list">
            {entries.map((entry, index) => (
              <div key={entry.name} style={{ borderColor: palette.series[index] }}>
                <strong>{Math.round((entry.value / total) * 100)}%</strong>
                <span>{entry.name}</span>
                <small>{format(entry.value)}</small>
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
function Busiest({ value }: { value: Overview }) {
  const max = Math.max(...value.weekday.map((d) => d.value), 0);
  const peak = value.weekday.find((d) => d.value === max && max > 0);
  return (
    <Panel
      title="Busiest day"
      description={
        peak ? 'Average WiFi users by weekday, ' + peak.day + ' leads' : 'Average WiFi users by weekday'
      }
    >
      {max ? (
        <div className="week-bars" role="img" aria-label={'Busiest day is ' + peak?.day}>
          {value.weekday.map((d) => (
            <div key={d.day} className={d === peak ? 'is-peak' : ''}>
              <small>{d === peak ? format(d.value) : ''}</small>
              <span style={{ height: Math.max(6, (d.value / max) * 100) + '%' }} />
              <em>{d.day}</em>
            </div>
          ))}
        </div>
      ) : (
        <Empty title="Not enough days yet" />
      )}
    </Panel>
  );
}
function VoucherGauge({ value }: { value: Overview }) {
  const ticks = 36;
  const filled = Math.round((Math.min(value.redemptionRate, 100) / 100) * ticks);
  return (
    <Panel title="Voucher redemption" description="Claimed vouchers used at the cashier">
      <div className="gauge">
        <svg viewBox="0 0 220 120" aria-hidden="true">
          {Array.from({ length: ticks }, (_, i) => {
            const angle = Math.PI - (i / (ticks - 1)) * Math.PI;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            return (
              <line
                key={i}
                x1={110 + 78 * cos}
                y1={110 - 78 * sin}
                x2={110 + 100 * cos}
                y2={110 - 100 * sin}
                className={i < filled ? 'gauge-on' : 'gauge-off'}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            );
          })}
        </svg>
        <div className="gauge-center">
          <strong>{value.redemptionRate}%</strong>
          <span>redeemed</span>
        </div>
      </div>
      <div className="gauge-stats">
        <span>
          Claimed<strong>{format(value.claimed)}</strong>
        </span>
        <span>
          Redeemed<strong>{format(value.redeemed)}</strong>
        </span>
      </div>
    </Panel>
  );
}
function Metrics({ value }: { value: Overview }) {
  const primary = [
    {
      label: 'Total WiFi users',
      value: value.users,
      previous: value.previous.users,
      hint: 'Unique visitors',
    },
    {
      label: 'Ad impressions',
      value: value.impressions,
      previous: value.previous.impressions,
      hint: 'Sponsored content viewed',
    },
    {
      label: 'Vouchers claimed',
      value: value.claimed,
      previous: value.previous.claimed,
      hint: 'Rewards issued',
    },
    {
      label: 'Vouchers redeemed',
      value: value.redeemed,
      previous: value.previous.redeemed,
      hint: 'Used at the cashier',
    },
  ];
  const secondary = [
    { label: 'New connections', value: format(value.newUsers), hint: 'First-time visitors' },
    { label: 'Returning visitors', value: format(value.returning), hint: 'Came back in this period' },
    {
      label: 'Avg. session duration',
      value: Math.floor(value.seconds / 60) + 'm ' + (value.seconds % 60) + 's',
      hint: 'Completed sessions',
    },
    { label: 'Campaign engagement', value: format(value.engagement), hint: 'Games completed' },
  ];
  return (
    <>
      <div className="metrics">
        {primary.map((metric) => (
          <article className="metric" key={metric.label}>
            <div>{metric.label}</div>
            <strong>{format(metric.value)}</strong>
            <small>
              {metric.previous ? (
                <>
                  <Delta current={metric.value} previous={metric.previous} />
                  vs previous period
                </>
              ) : (
                metric.hint
              )}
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
function Sponsors({ value }: { value: Overview }) {
  const total = value.sponsors.reduce((n, s) => n + s.impressions, 0);
  const sponsors = [...value.sponsors].sort((a, b) => b.impressions - a.impressions);
  return (
    <Panel title="Sponsor performance" description="Share of sponsored impressions">
      <ul className="sponsor-list">
        {sponsors.map((s) => (
          <li key={s.id}>
            <i style={{ backgroundColor: s.color }} />
            <div>
              <div>
                <strong>{s.name}</strong>
                <span>{total ? Math.round((s.impressions / total) * 100) : 0}%</span>
              </div>
              <div className="funnel-track">
                <span
                  style={{
                    width: (total ? (s.impressions / total) * 100 : 0) + '%',
                    backgroundColor: s.color,
                  }}
                />
              </div>
              <small>
                {s.plan} package · {format(s.impressions)} impressions · {format(s.engagement)} engaged
              </small>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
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
        {mode === 'reports' && (
          <Button disabled={!value} onClick={() => value && exportCsv(value)}>
            <Download size={16} /> Export CSV
          </Button>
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
            <div className="overview-side">
              <LiveCard value={value} canPresent={user.role !== 'Viewer'} />
              <AccessMix value={value} />
            </div>
          </div>
          <div className="overview-grid triple-grid">
            <Busiest value={value} />
            <VoucherGauge value={value} />
            <Funnel value={value} />
          </div>
          <div className="overview-grid secondary-grid">
            <CampaignTable value={value} />
            <Feed value={value} connection={connection} showStatus={false} limit={4} />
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
            <Sponsors value={value} />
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
