'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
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
  return <Change amount={Math.round(((current - previous) / previous) * 1000) / 10} unit="%" />;
}
function Change({ amount, unit }: { amount: number; unit: string }) {
  if (!amount) return <span className="delta">0{unit}</span>;
  const down = amount < 0;
  return (
    <span className={'delta ' + (down ? 'delta-down' : 'delta-up')}>
      {down ? (
        <ArrowDownRight size={12} role="img" aria-label="Down" />
      ) : (
        <ArrowUpRight size={12} role="img" aria-label="Up" />
      )}
      {Math.abs(amount)}
      {unit}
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
type Kpi = { label: string; value: number | string; previous?: number; hint: string };
const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const duration = (seconds: number) => Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's';
function Kpis({ items }: { items: Kpi[] }) {
  return (
    <div className="metrics">
      {items.map((metric) => (
        <article className="metric" key={metric.label}>
          <div>{metric.label}</div>
          <strong>{typeof metric.value === 'number' ? format(metric.value) : metric.value}</strong>
          <small>
            {metric.previous && typeof metric.value === 'number' ? (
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
  );
}
const overviewKpis = (value: Overview): Kpi[] => [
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
function Journey({ value }: { value: Overview }) {
  const steps = value.funnel;
  const max = Math.max(...steps.map((step) => step.value), 1);
  const first = steps[0]?.value ?? 0;
  const last = steps[steps.length - 1]?.value ?? 0;
  const endToEnd = first ? Math.round((last / first) * 1000) / 10 : 0;
  return (
    <Panel
      className="journey-panel"
      title="Visitor journey"
      description="From WiFi connection to a voucher used at the cashier. Percentages show who continued from the step before."
      action={
        <div className="journey-total">
          <strong>{endToEnd}%</strong>
          <span>connected to redeemed</span>
        </div>
      }
    >
      <ol className="journey">
        {steps.map((step, index) => (
          <li key={step.name} className={index === steps.length - 1 ? 'is-last' : ''}>
            <div>
              <span>{step.name}</span>
              {index > 0 && (
                <em
                  className="journey-rate"
                  title={
                    step.value > steps[index - 1].value
                      ? 'More than the step before, one visitor can count more than once'
                      : undefined
                  }
                >
                  {step.value > steps[index - 1].value
                    ? '100%+'
                    : share(step.value, steps[index - 1].value) + '%'}
                </em>
              )}
            </div>
            <strong>{format(step.value)}</strong>
            <div className="journey-track">
              <span style={{ '--size': step.value / max } as CSSProperties} />
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
const dayMs = 86400000;
const plural: Record<string, string> = {
  Mon: 'Mondays',
  Tue: 'Tuesdays',
  Wed: 'Wednesdays',
  Thu: 'Thursdays',
  Fri: 'Fridays',
  Sat: 'Saturdays',
  Sun: 'Sundays',
};
const compact = (n: number) => (n >= 1000 ? Math.round(n / 100) / 10 + 'k' : String(n));
const utcDay = new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'short', day: 'numeric' });
function Heatmap({ value }: { value: Overview }) {
  const days = value.trend;
  const users = new Map(days.map((day) => [day.date, day.users]));
  const positive = days.map((day) => day.users).filter((n) => n > 0);
  const low = Math.min(...positive);
  const high = Math.max(...positive);
  const level = (n: number) =>
    n <= 0 ? 0 : high === low ? 4 : 1 + Math.min(3, Math.floor(((n - low) / (high - low)) * 4));
  const peakValue = Math.max(...value.weekday.map((d) => d.value), 0);
  const peak = value.weekday.find((d) => d.value === peakValue && peakValue > 0);
  // Weekdays the range never reaches get a blank average instead of a misleading 0.
  const seen = new Set(days.map((day) => (new Date(day.date).getUTCDay() + 6) % 7));
  const weeks: { start: number; cells: { key: string; users?: number }[] }[] = [];
  if (days.length) {
    const first = Date.parse(days[0].date);
    const last = Date.parse(days[days.length - 1].date);
    for (
      let start = first - ((new Date(first).getUTCDay() + 6) % 7) * dayMs;
      start <= last;
      start += 7 * dayMs
    )
      weeks.push({
        start,
        cells: Array.from({ length: 7 }, (_, i) => {
          const key = new Date(start + i * dayMs).toISOString().slice(0, 10);
          return { key, users: users.get(key) };
        }),
      });
  }
  return (
    <Panel
      className="heatmap-panel"
      title="When visitors come"
      description={
        peak
          ? plural[peak.day] + ' are busiest, averaging ' + format(peak.value) + ' WiFi users'
          : 'Daily WiFi users by week'
      }
    >
      {positive.length ? (
        <>
          <div
            className="heatmap"
            role="table"
            aria-label="Daily WiFi users by week"
            style={{ gridTemplateRows: 'auto repeat(' + weeks.length + ', minmax(32px, 72px)) auto' }}
          >
            <div className="heatmap-row heatmap-head" role="row">
              <em role="columnheader">Week of</em>
              {value.weekday.map((d) => (
                <span key={d.day} role="columnheader" className={d === peak ? 'is-peak' : ''}>
                  {d.day}
                </span>
              ))}
            </div>
            {weeks.map((week) => (
              <div className="heatmap-row" role="row" key={week.start}>
                <em role="rowheader">{utcDay.format(new Date(week.start))}</em>
                {week.cells.map((cell) =>
                  cell.users === undefined ? (
                    <span key={cell.key} role="cell" className="heat heat-out" />
                  ) : (
                    <span
                      key={cell.key}
                      role="cell"
                      className={'heat heat-' + level(cell.users)}
                      title={
                        utcDay.format(new Date(cell.key)) + ': ' + format(cell.users) + ' WiFi users'
                      }
                    >
                      {cell.users > 0 && compact(cell.users)}
                    </span>
                  ),
                )}
              </div>
            ))}
            <div className="heatmap-row heatmap-avg" role="row">
              <em role="rowheader">Average</em>
              {value.weekday.map((d, index) => (
                <span key={d.day} role="cell" className={d === peak ? 'is-peak' : ''}>
                  {seen.has(index) ? compact(d.value) : ''}
                </span>
              ))}
            </div>
          </div>
          <div className="heatmap-legend" aria-hidden="true">
            Fewer
            {[1, 2, 3, 4].map((n) => (
              <i key={n} className={'heat-' + n} />
            ))}
            More
          </div>
        </>
      ) : (
        <Empty title="Not enough days yet">Try a wider date range or open a customer portal.</Empty>
      )}
    </Panel>
  );
}
function Loyalty({ value }: { value: Overview }) {
  const palette = useChartPalette();
  const [returning, fresh] = palette.series;
  const items = [
    { name: 'Returning', value: value.returning, color: returning },
    { name: 'New', value: value.newUsers, color: fresh },
  ];
  return (
    <Panel title="Visitor loyalty" description={'Average session lasts ' + duration(value.seconds)}>
      {value.users ? (
        <div className="mix">
          <div className="loyalty-figure">
            <strong>{share(value.returning, value.users)}%</strong>
            <span>of WiFi users came back in this period</span>
          </div>
          <div className="mix-bar" role="img" aria-label="New and returning visitor share">
            {items.map((item) => (
              <span key={item.name} style={{ flexGrow: item.value, backgroundColor: item.color }} />
            ))}
          </div>
          <div className="mix-list">
            {items.map((item) => (
              <div key={item.name} style={{ borderColor: item.color }}>
                <strong>{share(item.value, value.users)}%</strong>
                <span>{item.name}</span>
                <small>{format(item.value)}</small>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Empty title="No visitors yet" />
      )}
    </Panel>
  );
}
type Count = { label: string; value: number };
function Bars({ title, items, total }: { title: string; items: Count[]; total: number }) {
  if (!items.length) return null;
  return (
    <div className="response-group">
      <h3>{title}</h3>
      {items.map((item) => (
        <div key={item.label}>
          <div>
            <span>{item.label}</span>
            <span>{share(item.value, total)}%</span>
          </div>
          <div className="funnel-track">
            <span style={{ width: share(item.value, total) + '%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
function Responses({ value, canEdit }: { value: Overview; canEdit: boolean }) {
  const r = value.responses;
  const action = canEdit && (
    <Link className="inline-link" href="/dashboard/settings">
      Sign-in settings <ArrowRight size={14} />
    </Link>
  );
  if (!r.surveyOn && !r.profileOn)
    return (
      <Panel title="Visitor responses" description="Survey answers and profile segments" action={action}>
        <Empty title="Survey and profile sign-in are off">
          Turn on either sign-in method to learn who your WiFi visitors are.
        </Empty>
      </Panel>
    );
  const plural = (n: number, word: string) => format(n) + ' ' + word + (n === 1 ? '' : 's');
  return (
    <Panel
      title="Visitor responses"
      description={
        plural(r.answered, 'survey response') +
        ' and ' +
        plural(r.profile.total, 'profile') +
        ' in this view'
      }
      action={action}
    >
      <div className="responses">
        {r.surveyOn &&
          r.questions.map((q) => (
            <Bars key={q.question} title={q.question} items={q.options} total={q.total} />
          ))}
        {r.profileOn &&
          (r.profile.total ? (
            <div className="response-grid">
              <Bars title="Gender" items={r.profile.gender} total={r.profile.total} />
              <Bars title="Age group" items={r.profile.age} total={r.profile.total} />
              <Bars title="Top cities" items={r.profile.city} total={r.profile.total} />
            </div>
          ) : (
            <p className="muted-text">
              No profiles yet. Segments appear after the first visitor signs in.
            </p>
          ))}
      </div>
    </Panel>
  );
}
const none = <span className="muted-text">n/a</span>;
const percent = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 1000) / 10 + '%' : none;
const sum = <T,>(rows: T[], pick: (row: T) => number) => rows.reduce((n, row) => n + pick(row), 0);
const hiddenSides = (el: HTMLElement) =>
  [el.scrollLeft > 1 && 'left', el.scrollLeft + el.clientWidth < el.scrollWidth - 1 && 'right']
    .filter(Boolean)
    .join(' ');
function ReportTable({ label, children }: { label: string; children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState('');
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setHidden(hiddenSides(el)));
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={scroller}
      className="table-scroll report-scroll"
      data-hidden={hidden}
      onScroll={(event) => setHidden(hiddenSides(event.currentTarget))}
      role="region"
      aria-label={label}
      // Focusable only while it scrolls, so arrow keys can reach the hidden columns.
      tabIndex={hidden ? 0 : undefined}
    >
      <table className="report-table">{children}</table>
    </div>
  );
}
function PeriodSummary({ value, days }: { value: Overview; days: number }) {
  const p = value.previous;
  const rows: [string, number, number][] = [
    ['WiFi users', value.users, p.users],
    ['Ad impressions', value.impressions, p.impressions],
    ['Vouchers claimed', value.claimed, p.claimed],
    ['Vouchers redeemed', value.redeemed, p.redeemed],
  ];
  const previousRate = p.claimed ? Math.round((p.redeemed / p.claimed) * 1000) / 10 : 0;
  const points = Math.round((value.redemptionRate - previousRate) * 10) / 10;
  return (
    <Panel
      title="Period summary"
      description={
        shortDate(value.from) +
        ' to ' +
        shortDate(value.to) +
        ', compared with the ' +
        days +
        ' days before'
      }
    >
      <ReportTable label="Period summary">
        <thead>
          <tr>
            <th>Metric</th>
            <th className="num">This period</th>
            <th className="num report-previous">Previous period</th>
            <th className="num">Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, now, before]) => (
            <tr key={label}>
              <td className="report-strong">{label}</td>
              <td className="num">
                {format(now)}
                {before > 0 && <small className="report-was">was {format(before)}</small>}
              </td>
              <td className="num report-previous">{before ? format(before) : none}</td>
              <td className="num">{before ? <Delta current={now} previous={before} /> : none}</td>
            </tr>
          ))}
          <tr>
            <td className="report-strong">Redemption rate</td>
            <td className="num">
              {percent(value.redeemed, value.claimed)}
              {p.claimed > 0 && <small className="report-was">was {previousRate}%</small>}
            </td>
            <td className="num report-previous">{percent(p.redeemed, p.claimed)}</td>
            <td className="num">
              {p.claimed && value.claimed ? <Change amount={points} unit=" pts" /> : none}
            </td>
          </tr>
        </tbody>
      </ReportTable>
    </Panel>
  );
}
function StoreReport({ value }: { value: Overview }) {
  const { stores } = value;
  const users = sum(stores, (s) => s.users);
  const previousUsers = sum(stores, (s) => s.previousUsers);
  const claimed = sum(stores, (s) => s.claimed);
  const redeemed = sum(stores, (s) => s.redeemed);
  return (
    <Panel title="Stores" description="Every store in this view, busiest first">
      <ReportTable label="Stores">
        <thead>
          <tr>
            <th>Store</th>
            <th className="num">WiFi users</th>
            <th className="num">Change</th>
            <th className="num">Impressions</th>
            <th className="num">Claimed</th>
            <th className="num">Redeemed</th>
            <th className="num">Redemption</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {stores.map((store) => (
            <tr key={store.id}>
              <td>
                <Link className="table-link" href={'/dashboard/stores/' + store.id}>
                  <Store size={16} />
                  <span>
                    {store.name}
                    <small>{store.code}</small>
                  </span>
                </Link>
              </td>
              <td className="num">{format(store.users)}</td>
              <td className="num">
                {store.previousUsers ? (
                  <Delta current={store.users} previous={store.previousUsers} />
                ) : (
                  none
                )}
              </td>
              <td className="num">{format(store.impressions)}</td>
              <td className="num">{format(store.claimed)}</td>
              <td className="num">{format(store.redeemed)}</td>
              <td className="num">{percent(store.redeemed, store.claimed)}</td>
              <td>
                <Badge>{store.status}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
        {stores.length > 1 && (
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="num">{format(users)}</td>
              <td className="num">
                {previousUsers ? <Delta current={users} previous={previousUsers} /> : none}
              </td>
              <td className="num">{format(sum(stores, (s) => s.impressions))}</td>
              <td className="num">{format(claimed)}</td>
              <td className="num">{format(redeemed)}</td>
              <td className="num">{percent(redeemed, claimed)}</td>
              <td />
            </tr>
          </tfoot>
        )}
      </ReportTable>
      {!stores.length && <Empty title="No stores" />}
    </Panel>
  );
}
type CampaignRow = Overview['campaigns'][number];
function CampaignNumbers({ rows, rated = true }: { rows: CampaignRow[]; rated?: boolean }) {
  const impressions = sum(rows, (c) => c.impressions);
  const engagement = sum(rows, (c) => c.engagement);
  return (
    <>
      <td className="num">{format(impressions)}</td>
      <td className="num">{format(engagement)}</td>
      <td className="num">{rated ? percent(engagement, impressions) : none}</td>
      <td className="num">{format(sum(rows, (c) => c.claimed))}</td>
      <td className="num">{format(sum(rows, (c) => c.redeemed))}</td>
    </>
  );
}
function CampaignReport({ value }: { value: Overview }) {
  const [open, setOpen] = useState(false);
  const { campaigns } = value;
  // Rates on a handful of impressions (test runs) read as 100% and mislead sponsors.
  const floor = (campaigns[0]?.impressions ?? 0) * 0.01;
  const ranked = campaigns.filter((c) => c.impressions >= floor);
  const low = campaigns.filter((c) => c.impressions < floor);
  const row = (c: CampaignRow, rated: boolean) => (
    <tr key={c.id}>
      <td>
        <Link className="table-link" href={'/dashboard/campaigns/' + c.id}>
          <GameGlyph game={c.game} />
          <span>
            {c.name}
            <small>{c.sponsorName}</small>
          </span>
        </Link>
      </td>
      <td>
        <Badge>{c.status}</Badge>
      </td>
      <CampaignNumbers rows={[c]} rated={rated} />
    </tr>
  );
  return (
    <Panel title="Campaigns" description="Every campaign, ranked by sponsored impressions">
      <ReportTable label="Campaigns">
        <thead>
          <tr>
            <th>Campaign</th>
            <th>Status</th>
            <th className="num">Impressions</th>
            <th className="num">Engaged</th>
            <th className="num">Rate</th>
            <th className="num">Claimed</th>
            <th className="num">Redeemed</th>
          </tr>
        </thead>
        <tbody>
          {ranked.map((c) => row(c, true))}
          {low.length > 0 && (
            <tr>
              <td>
                <button
                  type="button"
                  className="report-toggle"
                  aria-expanded={open}
                  onClick={() => setOpen(!open)}
                >
                  <ChevronDown size={16} />
                  <span>
                    {low.length} low-traffic {low.length === 1 ? 'campaign' : 'campaigns'}
                    <small>Under 1% of the top campaign</small>
                  </span>
                </button>
              </td>
              <td />
              <CampaignNumbers rows={low} rated={false} />
            </tr>
          )}
          {open && low.map((c) => row(c, false))}
        </tbody>
        {campaigns.length > 1 && (
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td />
              <CampaignNumbers rows={campaigns} />
            </tr>
          </tfoot>
        )}
      </ReportTable>
      {!campaigns.length && <Empty title="No campaigns" />}
    </Panel>
  );
}
function SponsorReport({ value }: { value: Overview }) {
  const total = sum(value.sponsors, (s) => s.impressions);
  const sponsors = [...value.sponsors].sort((a, b) => b.impressions - a.impressions);
  return (
    <Panel title="Sponsors" description="Delivery per sponsor, for package reviews">
      <ReportTable label="Sponsors">
        <thead>
          <tr>
            <th>Sponsor</th>
            <th className="num">Campaigns</th>
            <th className="num">Impressions</th>
            <th className="num">Share</th>
            <th className="num">Engaged</th>
            <th className="num">Rate</th>
            <th className="num">Vouchers claimed</th>
          </tr>
        </thead>
        <tbody>
          {sponsors.map((s) => (
            <tr key={s.id}>
              <td>
                <span className="report-name">
                  <i style={{ backgroundColor: s.color }} />
                  <span>
                    {s.name}
                    <small>{s.plan} package</small>
                  </span>
                </span>
              </td>
              <td className="num">{s.campaigns ? s.active + ' of ' + s.campaigns + ' live' : none}</td>
              <td className="num">{format(s.impressions)}</td>
              <td className="num">{s.campaigns && total ? share(s.impressions, total) + '%' : none}</td>
              <td className="num">{format(s.engagement)}</td>
              <td className="num">{percent(s.engagement, s.impressions)}</td>
              <td className="num">{format(s.claimed)}</td>
            </tr>
          ))}
        </tbody>
      </ReportTable>
      {!value.sponsors.length && <Empty title="No sponsors" />}
    </Panel>
  );
}
function exportCsv(value: Overview) {
  const render = (input: unknown) => {
    const text = String(input);
    return '"' + (/^[=+\-@\t\r]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
  };
  const p = value.previous;
  const lines = [
    ['Period', value.from, value.to],
    [],
    ['Metric', 'This period', 'Previous period'],
    ['WiFi users', value.users, p.users],
    ['Ad impressions', value.impressions, p.impressions],
    ['Vouchers claimed', value.claimed, p.claimed],
    ['Vouchers redeemed', value.redeemed, p.redeemed],
    [],
    ['Date', 'WiFi users', 'New users', 'Returning', 'Impressions'],
    ...value.trend.map((row) => [
      row.date,
      row.users,
      row.newUsers,
      Math.max(0, row.users - row.newUsers),
      row.impressions,
    ]),
    [],
    [
      'Store',
      'Code',
      'WiFi users',
      'Previous period',
      'Impressions',
      'Claimed',
      'Redeemed',
      'Redemption rate %',
      'Status',
    ],
    ...value.stores.map((s) => [
      s.name,
      s.code,
      s.users,
      s.previousUsers,
      s.impressions,
      s.claimed,
      s.redeemed,
      s.claimed ? s.redemptionRate : '',
      s.status,
    ]),
    [],
    [
      'Campaign',
      'Sponsor',
      'Status',
      'Impressions',
      'Engaged',
      'Engagement rate %',
      'Claimed',
      'Redeemed',
    ],
    ...value.campaigns.map((c) => [
      c.name,
      c.sponsorName,
      c.status,
      c.impressions,
      c.engagement,
      c.impressions ? c.rate : '',
      c.claimed,
      c.redeemed,
    ]),
    [],
    [
      'Sponsor',
      'Package',
      'Campaigns',
      'Live campaigns',
      'Impressions',
      'Engaged',
      'Engagement rate %',
      'Vouchers claimed',
    ],
    ...value.sponsors.map((s) => [
      s.name,
      s.plan,
      s.campaigns,
      s.active,
      s.impressions,
      s.engagement,
      s.impressions ? s.rate : '',
      s.claimed,
    ]),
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
const pages: Record<string, [string, string]> = {
  overview: ['Overview', 'A quick read on WiFi traffic, live stores and leading campaigns.'],
  analytics: ['User analytics', 'How visitors reach the WiFi, when they come and what they share.'],
  reports: ['Reports', 'Store, campaign and sponsor results to review and export.'],
};
export function Analytics({ mode = 'overview' }: { mode?: string }) {
  const [filters, setFilters] = useState<Filters>(defaults);
  const { value, error, connection, loading } = useAnalytics(filters);
  const { hosted, user } = useAdmin();
  const [title, description] = pages[mode] ?? pages.overview;
  return (
    <>
      <Title title={title} description={description}>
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
          {mode === 'analytics' ? (
            <>
              <Journey value={value} />
              <div className="overview-grid">
                <Heatmap value={value} />
                <div className="overview-side">
                  <AccessMix value={value} />
                  <Loyalty value={value} />
                </div>
              </div>
              <Responses value={value} canEdit={user.role === 'Admin'} />
            </>
          ) : mode === 'reports' ? (
            <div className="report-stack">
              <PeriodSummary value={value} days={filters.days} />
              <StoreReport value={value} />
              <CampaignReport value={value} />
              <SponsorReport value={value} />
            </div>
          ) : (
            <>
              <Kpis items={overviewKpis(value)} />
              <div className="overview-grid">
                <Trend value={value} />
                <div className="overview-side">
                  <LiveCard value={value} canPresent={user.role !== 'Viewer'} />
                  <VoucherGauge value={value} />
                </div>
              </div>
              <div className="overview-grid secondary-grid">
                <CampaignTable value={value} />
                <Feed value={value} connection={connection} showStatus={false} limit={4} />
              </div>
            </>
          )}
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
