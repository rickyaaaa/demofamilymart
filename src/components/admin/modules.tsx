'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Gamepad2,
  Gift,
  Image as ImageIcon,
  MapPin,
  Play,
  Plus,
  QrCode,
  Radio,
  ScanLine,
  Search,
  Store as StoreIcon,
  Ticket,
  Trash2,
  Upload,
} from 'lucide-react';
import { Badge, Confirm, Empty, ErrorState, Field, Loading, Qr, Title } from '@/components/ui/shared';
import { Button } from '@/components/ui/button';
import { request, errorText } from '@/lib/client';
import {
  accessMethods,
  defaultAccess,
  type AccessMethod,
  canEdit,
  campaignFor,
  gameNames,
  rupiah,
  shareableOrigin,
  type Campaign,
  type Settings,
  type Sponsor,
  type Store,
} from '@/lib/model';
import type { Workspace } from '@/lib/overview';
import { useAdmin } from './shell';
import { useAnalytics, useWorkspace } from './live';
import { Feed, format } from './analytics';
import { Campaigns } from './campaigns';
import { MobilePreview } from './portal-preview';
import { MiniGamePreview } from '@/components/customer/mini-games';

type ModuleProps = { data: Workspace; refresh: () => Promise<Workspace | null> };
const newSponsor: Sponsor = {
  id: '',
  name: '',
  category: '',
  color: '#00783f',
  logo: '',
  description: '',
  contact: '',
  email: '',
  website: '',
  social: '',
  plan: 'Basic',
};
const newStore: Store = {
  id: '',
  name: '',
  code: '',
  address: '',
  city: '',
  region: '',
  status: 'Active',
  gateway: '',
};
const packages = {
  Basic: 'Welcome screen, sponsor logo, banner, campaign QR, and basic reporting.',
  Engage:
    'Basic inventory plus sponsored video, games, vouchers, social links, and multi-store analytics.',
  Premium:
    'Engage inventory plus category exclusivity, WiFi takeover, custom games, in-store execution, and executive reporting.',
};
const categories = [
  'Welcome banner',
  'Sponsor logo',
  'Sponsored video',
  'Promotional image',
  'Game asset',
];
const date = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { timeZone: 'Asia/Jakarta' });
const publicPortal = (origin: string, code: string) =>
  origin + '/connect?store=' + encodeURIComponent(code) + '&via=qr';

export default function DashboardModules({ section, id }: { section: string; id?: string }) {
  const { data, error, refresh } = useWorkspace();
  if (!data)
    return (
      <>
        {error ? (
          <>
            <ErrorState message={error} />
            <Button onClick={refresh}>Retry</Button>
          </>
        ) : (
          <div className="dashboard-skeleton" aria-label="Loading workspace" role="status">
            <div />
            <div />
            <div />
          </div>
        )}
      </>
    );
  const props = { data, refresh };
  if (section === 'campaigns') return <Campaigns {...props} id={id} />;
  if (section === 'sponsors') return <Sponsors {...props} />;
  if (section === 'stores') return <Stores {...props} id={id} />;
  if (section === 'content') return <Content {...props} />;
  if (section === 'games') return <Games {...props} />;
  if (section === 'vouchers') return <Vouchers {...props} />;
  if (section === 'presentation') return <Presentation {...props} />;
  return <Preferences {...props} />;
}
function StoreQr({ store, heading = 'Customer portal QR' }: { store: Store; heading?: string }) {
  const { origin } = useAdmin();
  const [copy, setCopy] = useState('');
  const url = publicPortal(origin, store.code);
  const enabled = shareableOrigin(origin);
  return (
    <section className="panel padded qr-panel">
      <h2>{heading}</h2>
      <p>
        {store.name} · {store.code}
      </p>
      {enabled ? (
        <Qr value={url} size={178} />
      ) : (
        <div className="qr-unavailable">
          <QrCode size={25} />
          <span>Set APP_PUBLIC_URL to a shared host to display the store QR.</span>
        </div>
      )}
      <div className="row-buttons">
        {enabled && (
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setCopy('Link copied.');
              } catch {
                setCopy('Copy the visible link.');
              }
            }}
          >
            <Copy size={15} /> Copy link
          </Button>
        )}
        <Button variant="outline" asChild>
          <a href={url} target="_blank" rel="noreferrer">
            Open <ExternalLink size={15} />
          </a>
        </Button>
      </div>
      {enabled && (
        <a className="qr-url" href={url} target="_blank" rel="noreferrer">
          {url}
        </a>
      )}
      {copy && <span role="status">{copy}</span>}
    </section>
  );
}
function Sponsors({ data, refresh }: ModuleProps) {
  const { user } = useAdmin();
  const [edit, setEdit] = useState<Sponsor | null>(null);
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const { value } = useAnalytics({ store: '', days: 30, live: false });
  const rows = data.sponsors.filter(
    (s) =>
      (!plan || s.plan === plan) &&
      (s.name + ' ' + s.category).toLowerCase().includes(search.toLowerCase()),
  );
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await request('/api/sponsor', edit);
      await refresh();
      setEdit(null);
      setMsg('Sponsor saved.');
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Title
        title={edit ? (edit.id ? 'Edit sponsor' : 'Add sponsor') : 'Sponsors'}
        description="Illustrative brand profiles, packages, and campaign performance."
      >
        {!edit && user.role === 'Admin' && (
          <Button onClick={() => setEdit(newSponsor)}>
            <Plus size={16} /> New sponsor
          </Button>
        )}
      </Title>
      {err && <ErrorState message={err} />}{' '}
      {msg && !edit && (
        <div className="notice notice-success" role="status">
          {msg}
        </div>
      )}
      {edit ? (
        <form className="panel padded stack" onSubmit={save}>
          <div className="form-grid">
            {(['name', 'category', 'logo', 'contact', 'email', 'website', 'social'] as const).map(
              (key) => (
                <Field
                  key={key}
                  label={
                    {
                      name: 'Sponsor name',
                      category: 'Brand category',
                      logo: 'Brand logo URL',
                      contact: 'Contact person',
                      email: 'Contact email',
                      website: 'Website URL',
                      social: 'Social profile URL',
                    }[key]
                  }
                >
                  <input
                    required={key === 'name' || key === 'category'}
                    type={key === 'email' ? 'email' : 'text'}
                    value={edit[key]}
                    onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
                  />
                </Field>
              ),
            )}
            <Field label="Brand color">
              <input
                type="color"
                value={edit.color}
                onChange={(e) => setEdit({ ...edit, color: e.target.value })}
              />
            </Field>
            <Field label="Sponsorship package">
              <select
                value={edit.plan}
                onChange={(e) => setEdit({ ...edit, plan: e.target.value as Sponsor['plan'] })}
              >
                {Object.keys(packages).map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
            <Field label="Description" wide>
              <textarea
                value={edit.description}
                onChange={(e) => setEdit({ ...edit, description: e.target.value })}
              />
            </Field>
          </div>
          <div className="row-buttons">
            <Button type="button" variant="outline" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button disabled={busy}>{busy ? 'Saving…' : 'Save sponsor'}</Button>
          </div>
        </form>
      ) : (
        <>
          <div className="list-toolbar panel">
            <label className="search-field">
              <Search size={16} />
              <input
                aria-label="Search sponsors"
                placeholder="Search sponsors…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Sponsorship package"
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
            >
              <option value="">All packages</option>
              {Object.keys(packages).map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
          <div className="tile-grid">
            {rows.map((s) => {
              const metrics = value?.sponsors.find((item) => item.id === s.id);
              return (
                <article className="panel padded sponsor-tile" key={s.id}>
                  <div className="sponsor-tile-top">
                    <span className="sponsor-monogram" style={{ color: s.color }}>
                      {s.logo ? (
                        <img src={s.logo} alt="" />
                      ) : (
                        s.name
                          .split(' ')
                          .slice(0, 2)
                          .map((x) => x[0])
                          .join('')
                      )}
                    </span>
                    <Badge tone="blue">{s.plan}</Badge>
                  </div>
                  <h2>{s.name}</h2>
                  <p>{s.category} · Illustrative</p>
                  <p>{s.description}</p>
                  <div className="stat-breakdown">
                    <span>
                      Active campaigns<strong>{metrics?.active ?? '–'}</strong>
                    </span>
                    <span>
                      Impressions<strong>{metrics ? format(metrics.impressions) : '–'}</strong>
                    </span>
                  </div>
                  {user.role === 'Admin' && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setErr('');
                        setEdit(s);
                      }}
                    >
                      Edit sponsor
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
          {!rows.length && <Empty title="No sponsors match the filters" />}
          <section className="panel padded">
            <h2>Sponsorship packages</h2>
            <div className="package-grid">
              {Object.entries(packages).map(([name, features]) => (
                <div key={name}>
                  <h3>{name}</h3>
                  <p>{features}</p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
function Stores({ data, refresh, id }: ModuleProps & { id?: string }) {
  const { user } = useAdmin();
  const selected = data.stores.find((s) => s.id === id);
  const [edit, setEdit] = useState<Store | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const { value } = useAnalytics({ store: selected?.id ?? '', days: 30, live: false });
  const rows = data.stores.filter(
    (s) =>
      (!status || s.status === status) &&
      (s.name + ' ' + s.code + ' ' + s.city).toLowerCase().includes(search.toLowerCase()),
  );
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await request('/api/store', edit);
      await refresh();
      setEdit(null);
      setMsg('Store saved.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {id && (
        <Link className="back-link" href="/dashboard/stores">
          <ArrowLeft size={16} /> All stores
        </Link>
      )}
      <Title
        title={edit ? (edit.id ? 'Edit store' : 'Add store') : (selected?.name ?? 'Store locations')}
        description="Manage illustrative FamilyMart locations, campaign assignments, and portal access."
      >
        {user.role === 'Admin' && !edit && (
          <Button onClick={() => setEdit(selected ?? newStore)}>
            {!selected && <Plus size={16} />} {selected ? 'Edit store' : 'New store'}
          </Button>
        )}
      </Title>
      {error && <ErrorState message={error} />}{' '}
      {msg && (
        <div className="notice notice-success" role="status">
          {msg}
        </div>
      )}
      {edit ? (
        <form className="panel padded stack" onSubmit={save}>
          <div className="form-grid">
            {(['name', 'code', 'address', 'city', 'region', 'gateway'] as const).map((key) => (
              <Field
                key={key}
                label={
                  {
                    name: 'Store name',
                    code: 'Store code',
                    address: 'Illustrative address',
                    city: 'City',
                    region: 'Region',
                    gateway: 'WiFi gateway identifier',
                  }[key]
                }
              >
                <input
                  required={key !== 'address'}
                  value={edit[key]}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      [key]: key === 'code' ? e.target.value.toUpperCase() : e.target.value,
                    })
                  }
                />
              </Field>
            ))}
            <Field label="Store status">
              <select
                value={edit.status}
                onChange={(e) => setEdit({ ...edit, status: e.target.value as Store['status'] })}
              >
                <option>Active</option>
                <option>Offline</option>
              </select>
            </Field>
          </div>
          <div className="row-buttons">
            <Button type="button" variant="outline" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button disabled={busy}>{busy ? 'Saving…' : 'Save store'}</Button>
          </div>
        </form>
      ) : selected ? (
        <div className="management-layout">
          <div className="management-main">
            <section className="panel padded">
              <div className="panel-header flush">
                <h2>Store details</h2>
                <Badge>{selected.status}</Badge>
              </div>
              <dl className="detail-list">
                <div>
                  <dt>Store code</dt>
                  <dd>{selected.code}</dd>
                </div>
                <div>
                  <dt>Gateway</dt>
                  <dd>{selected.gateway} (simulated)</dd>
                </div>
                <div>
                  <dt>Address</dt>
                  <dd>{selected.address}</dd>
                </div>
                <div>
                  <dt>Region</dt>
                  <dd>
                    {selected.city}, {selected.region}
                  </dd>
                </div>
              </dl>
              <div className="stat-breakdown">
                <span>
                  WiFi users<strong>{format(value?.users ?? 0)}</strong>
                </span>
                <span>
                  Active sessions<strong>{format(value?.active ?? 0)}</strong>
                </span>
                <span>
                  Redemptions<strong>{format(value?.redeemed ?? 0)}</strong>
                </span>
              </div>
            </section>
            <section className="panel padded">
              <h2>Campaign assignments</h2>
              <div className="detail-links">
                {data.campaigns
                  .filter((c) => !c.stores.length || c.stores.includes(selected.id))
                  .map((c) => (
                    <Link key={c.id} href={'/dashboard/campaigns/' + c.id}>
                      <MegaphoneIcon />
                      {c.name}
                      <Badge>{c.status}</Badge>
                      <ArrowRight size={15} />
                    </Link>
                  ))}
              </div>
              <p>Set store targets in the campaign editor.</p>
            </section>
          </div>
          <StoreQr store={selected} />
        </div>
      ) : id ? (
        <Empty title="Store was not found" />
      ) : (
        <section className="panel">
          <div className="list-toolbar">
            <label className="search-field">
              <Search size={16} />
              <input
                aria-label="Search stores"
                placeholder="Search store name, code, or city…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select aria-label="Store status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option>Active</option>
              <option>Offline</option>
            </select>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Store</th>
                  <th>Location</th>
                  <th>Gateway</th>
                  <th>Status</th>
                  <th>Connections</th>
                  <th>Redemptions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((store) => {
                  const metrics = value?.stores.find((s) => s.id === store.id);
                  return (
                    <tr key={store.id}>
                      <td>
                        <Link className="table-link" href={'/dashboard/stores/' + store.id}>
                          <span className="campaign-mini tone-0">
                            <StoreIcon size={16} />
                          </span>
                          <span>
                            {store.name}
                            <small>{store.code}</small>
                          </span>
                        </Link>
                      </td>
                      <td>
                        {store.city}
                        <small>{store.region}</small>
                      </td>
                      <td>{store.gateway}</td>
                      <td>
                        <Badge>{store.status}</Badge>
                      </td>
                      <td>{format(metrics?.users ?? 0)}</td>
                      <td>{format(metrics?.redeemed ?? 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!rows.length && <Empty title="No matching stores" />}
          <div className="table-footer">
            <span>{rows.length} illustrative locations</span>
          </div>
        </section>
      )}
    </>
  );
}
function MegaphoneIcon() {
  return <Radio size={16} />;
}
function Content({ data, refresh }: ModuleProps) {
  const { user, hosted } = useAdmin();
  const [upload, setUpload] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [filter, setFilter] = useState('');
  const [confirm, setConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const rows = data.assets.filter((a) => !filter || a.category === filter);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr('');
    setMsg('');
    setProgress(0);
    const body = new FormData(e.currentTarget);
    const file = body.get('file');
    if (file instanceof File && file.size > (hosted ? 4 : 12) * 1024 * 1024) {
      setProgress(null);
      setErr('Choose a smaller file for this deployment.');
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/assets');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = async () => {
      setProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        setUpload(false);
        setMsg('Asset uploaded.');
        await refresh();
      } else {
        try {
          setErr(JSON.parse(xhr.responseText).error);
        } catch {
          setErr('Upload failed.');
        }
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setErr('Upload failed. Check your connection and retry.');
    };
    xhr.send(body);
  }
  async function remove() {
    setDeleting(true);
    setErr('');
    try {
      await request('/api/asset-delete', { id: confirm });
      await refresh();
      setMsg('Asset removed from the library.');
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setDeleting(false);
      setConfirm('');
    }
  }
  return (
    <>
      <Title
        title="Content management"
        description="Manage media assets and customer-facing portal content."
      >
        {user.role === 'Admin' && (
          <Button onClick={() => setUpload(!upload)}>
            <Upload size={16} /> {upload ? 'Close upload' : 'Upload asset'}
          </Button>
        )}
      </Title>
      {err && <ErrorState message={err} />}{' '}
      {msg && (
        <div className="notice notice-success" role="status">
          {msg}
        </div>
      )}
      {upload && (
        <form className="panel padded stack" onSubmit={submit}>
          <h2>Upload media</h2>
          <div className="form-grid">
            <Field label="Asset name">
              <input name="name" required maxLength={180} />
            </Field>
            <Field label="Media category">
              <select name="category">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field
              label="Media file"
              help={(hosted ? '4' : '12') + ' MB max · PNG, JPEG, WebP, MP4, WebM'}
              wide
            >
              <input
                name="file"
                type="file"
                required
                accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
              />
            </Field>
          </div>
          {progress !== null && (
            <label className="field">
              <span>Upload {progress}%</span>
              <progress max={100} value={progress} />
            </label>
          )}
          <Button type="submit" disabled={progress !== null}>
            {progress === null ? 'Upload to library' : 'Uploading…'}
          </Button>
        </form>
      )}
      <div className="list-toolbar panel">
        <select aria-label="Media category" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All asset types</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Link className="inline-link" href="/dashboard/settings">
          Edit terms, privacy, and portal messages <ArrowRight size={15} />
        </Link>
      </div>
      <div className="tile-grid">
        {rows.map((asset) => (
          <article className="panel asset-tile" key={asset.id}>
            {asset.kind === 'image' ? (
              <img src={asset.url} alt={asset.name} />
            ) : (
              <video src={asset.url} controls preload="metadata" />
            )}
            <div className="padded">
              <h2>{asset.name}</h2>
              <p>{asset.category}</p>
              <div className="row-buttons">
                <Button asChild variant="outline">
                  <a href={asset.url} target="_blank" rel="noreferrer">
                    Open asset <ExternalLink size={14} />
                  </a>
                </Button>
                {user.role === 'Admin' && (
                  <Button
                    aria-label={'Remove ' + asset.name}
                    variant="ghost"
                    size="icon"
                    onClick={() => setConfirm(asset.id)}
                  >
                    <Trash2 size={16} />
                  </Button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {!rows.length && (
        <Empty title="No media in this category">Upload a sponsor asset to use in campaigns.</Empty>
      )}
      <Confirm
        open={Boolean(confirm)}
        onClose={() => setConfirm('')}
        title="Remove asset from the library?"
        description="Campaigns and sponsors must stop using the asset before it can be removed."
        accept="Remove asset"
        danger
        pending={deleting}
        onAccept={remove}
      />
    </>
  );
}
function Games({ data }: ModuleProps) {
  const [active, setActive] = useState<Campaign | null>(null);
  const [feedback, setFeedback] = useState('');
  const games = Object.entries(gameNames);
  return (
    <>
      <Title
        title="Game management"
        description="Review playable game templates and configure items in their campaigns."
      />
      <div className="tile-grid">
        {games.map(([key, title], index) => {
          const campaign =
            data.campaigns.find((c) => c.game === key && c.status === 'Active') ??
            data.campaigns.find((c) => c.game === key);
          const playableStore =
            campaign &&
            data.stores.find(
              (store) =>
                store.status === 'Active' && campaignFor(data.campaigns, store.id)?.id === campaign.id,
            );
          return (
            <article className="panel padded game-tile" key={key}>
              <span className={'campaign-mini tone-' + (index % 3)}>
                <Gamepad2 size={20} />
              </span>
              <Badge tone="green">Playable</Badge>
              <h2>{title}</h2>
              <p>{campaign ? 'Configured in ' + campaign.name : 'Configure this game in a campaign.'}</p>
              {campaign && (
                <div className="row-buttons">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setActive(campaign);
                      setFeedback('');
                    }}
                  >
                    <Play size={15} /> Try preview
                  </Button>
                  <Button variant="ghost" asChild>
                    <Link href={'/dashboard/campaigns/' + campaign.id}>
                      Configure <ArrowRight size={15} />
                    </Link>
                  </Button>
                  {playableStore && ['scratch', 'memory', 'puzzle'].includes(key) && (
                    <Button variant="ghost" asChild>
                      <Link
                        href={'/connect?store=' + encodeURIComponent(playableStore.code)}
                        target="_blank"
                      >
                        Open demo <ExternalLink size={14} />
                      </Link>
                    </Button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {active && (
        <section className="panel padded stack">
          <div className="panel-header flush">
            <div>
              <h2>{gameNames[active.game]} preview</h2>
              <p>Preview outcomes do not create vouchers or analytics events.</p>
            </div>
            <Button variant="ghost" onClick={() => setActive(null)}>
              Close
            </Button>
          </div>
          {['scratch', 'memory', 'puzzle'].includes(active.game) ? (
            <MiniGamePreview
              key={active.id}
              campaign={active}
              sponsor={data.sponsors.find((s) => s.id === active.sponsor)?.name ?? 'Demo sponsor'}
            />
          ) : active.game === 'spin' ? (
            <Button
              onClick={() => {
                let draw = Math.random() * active.prizes.reduce((n, p) => n + p.weight, 0);
                const prize = active.prizes.find((p) => (draw -= p.weight) < 0);
                setFeedback(prize ? 'Preview outcome: ' + prize.label : 'No reward');
              }}
            >
              <Gift size={17} /> Try a spin
            </Button>
          ) : (
            active.questions[0] && (
              <div className="stack">
                <strong>{active.questions[0].prompt}</strong>
                {active.questions[0].options.map((option, index) => (
                  <Button
                    variant="outline"
                    key={index}
                    onClick={() =>
                      setFeedback(
                        index === active.questions[0].correct ? 'Correct answer' : 'Try another answer',
                      )
                    }
                  >
                    {option}
                  </Button>
                ))}
              </div>
            )
          )}
          {feedback && (
            <div className="notice notice-success" role="status">
              {feedback}
            </div>
          )}
        </section>
      )}
    </>
  );
}
function Vouchers({ data, refresh }: ModuleProps) {
  const { user } = useAdmin();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = [...data.vouchers]
    .reverse()
    .filter(
      (v) =>
        (!status || v.status === status) &&
        (v.code + ' ' + v.title).toLowerCase().includes(search.toLowerCase()),
    );
  const pages = Math.max(1, Math.ceil(rows.length / 12));
  const current = Math.min(page, pages);
  async function cancel() {
    setBusy(true);
    setError('');
    try {
      await request('/api/cancel-voucher', { id: confirm });
      await refresh();
      setMsg('Voucher cancelled.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      setConfirm('');
    }
  }
  return (
    <>
      <Title title="Vouchers" description="Review issued rewards and monitor redemption status.">
        {canEdit(user.role) && (
          <Button asChild>
            <Link href="/redeem">
              <ScanLine size={17} /> Open cashier
            </Link>
          </Button>
        )}
      </Title>
      {error && <ErrorState message={error} />}{' '}
      {msg && (
        <div className="notice notice-success" role="status">
          {msg}
        </div>
      )}
      <section className="panel">
        <div className="list-toolbar">
          <label className="search-field">
            <Search size={16} />
            <input
              aria-label="Search vouchers"
              placeholder="Search voucher code or reward…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <select
            aria-label="Voucher status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {['Available', 'Claimed', 'Redeemed', 'Expired', 'Cancelled'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <Button variant="ghost" onClick={() => refresh()}>
            Refresh
          </Button>
        </div>
        {rows.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Campaign</th>
                  <th>Value</th>
                  <th>Status</th>
                  <th>Expiration</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice((current - 1) * 12, current * 12).map((v) => (
                  <tr key={v.id}>
                    <td>
                      <strong>{v.code}</strong>
                      <small>{v.title}</small>
                    </td>
                    <td>
                      {data.campaigns.find((c) => c.id === v.campaign)?.name ?? 'Archived campaign'}
                    </td>
                    <td>
                      {v.rewardType === 'Free item'
                        ? 'Free item'
                        : v.rewardType === 'Percentage discount'
                          ? v.value + '%'
                          : rupiah(v.value)}
                    </td>
                    <td>
                      <Badge>{v.status}</Badge>
                    </td>
                    <td>{date(v.expires)}</td>
                    <td>
                      <div className="row-actions">
                        {v.status === 'Claimed' && canEdit(user.role) && (
                          <Button variant="outline" asChild>
                            <Link href={'/redeem?code=' + v.code}>Validate</Link>
                          </Button>
                        )}
                        {v.status === 'Claimed' && user.role === 'Admin' && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={'Cancel ' + v.code}
                            onClick={() => setConfirm(v.id)}
                          >
                            <Trash2 size={16} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No vouchers in this view">
            Complete a sponsor game in the customer portal to issue a reward.
          </Empty>
        )}
        <div className="table-footer">
          <span>{rows.length} vouchers</span>
          <div>
            <Button variant="outline" disabled={current === 1} onClick={() => setPage(current - 1)}>
              Previous
            </Button>
            <span>
              {current} / {pages}
            </span>
            <Button variant="outline" disabled={current === pages} onClick={() => setPage(current + 1)}>
              Next
            </Button>
          </div>
        </div>
      </section>
      <Confirm
        open={Boolean(confirm)}
        onClose={() => setConfirm('')}
        title="Cancel this voucher?"
        description="The code will no longer be redeemable."
        accept="Cancel voucher"
        danger
        pending={busy}
        onAccept={cancel}
      />
    </>
  );
}
function Presentation({ data, refresh }: ModuleProps) {
  const { user, origin } = useAdmin();
  const [storeId, setStore] = useState(data.stores.find((s) => s.status === 'Active')?.id ?? '');
  const [campaignId, setCampaign] = useState('');
  const [reset, setReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [frame, setFrame] = useState(0);
  const store = data.stores.find((s) => s.id === storeId);
  const { value, connection, loading } = useAnalytics({ store: storeId, days: 7, live: true });
  const active = campaignId ? data.campaigns.find((c) => c.id === campaignId) : undefined;
  async function activate() {
    if (!active) return;
    setBusy(true);
    setError('');
    try {
      await request('/api/campaign-action', { id: active.id, operation: 'activate' });
      await refresh();
      setMessage(
        'Campaign activated. New portal sessions use the eligible campaign with the highest priority.',
      );
      setFrame(frame + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function resetDemo() {
    setBusy(true);
    setError('');
    try {
      await request('/api/demo-reset', { confirm: true });
      await refresh();
      setMessage('Live demo sessions, vouchers and events reset.');
      setFrame(frame + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      setReset(false);
    }
  }
  return (
    <>
      <Title
        title="Presentation mode"
        description="Share a store QR, preview a campaign, and follow activity during the pitch."
      >
        {canEdit(user.role) && (
          <Button variant="outline" asChild>
            <Link href={'/redeem?store=' + storeId}>
              <ScanLine size={17} /> Open cashier
            </Link>
          </Button>
        )}
        {user.role === 'Admin' && (
          <Button variant="outline" onClick={() => setReset(true)}>
            Reset live demo
          </Button>
        )}
      </Title>
      {error && <ErrorState message={error} />}{' '}
      {message && (
        <div className="notice notice-success" role="status">
          {message}
        </div>
      )}
      <div className="list-toolbar panel presentation-toolbar">
        <Field label="Demo store">
          <select value={storeId} onChange={(e) => setStore(e.target.value)}>
            {data.stores
              .filter((s) => s.status === 'Active')
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Campaign preview">
          <select value={campaignId} onChange={(e) => setCampaign(e.target.value)}>
            <option value="">Use eligible live campaign</option>
            {data.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.status}
              </option>
            ))}
          </select>
        </Field>
        {active && canEdit(user.role) && (
          <Button onClick={activate} disabled={busy || active.status === 'Active'}>
            <Play size={16} />
            {active.status === 'Active' ? 'Already active' : 'Activate campaign'}
          </Button>
        )}
      </div>
      {value && (
        <div className="presentation-metrics">
          {[
            ['WiFi users', value.users],
            ['Impressions', value.impressions],
            ['Vouchers claimed', value.claimed],
            ['Vouchers redeemed', value.redeemed],
          ].map(([label, metric]) => (
            <div key={label} className="panel padded">
              <span>{label}</span>
              <strong>{metric}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="presentation-grid">
        {store && (
          <MobilePreview
            key={[frame, store.id, campaignId].join(':')}
            data={data}
            store={store}
            campaign={active}
            initialScreen={active?.bannerFormat === 'full' ? 'sponsor' : 'welcome'}
          />
        )}
        <div className="management-main">
          {store && <StoreQr store={store} />}
          {value ? (
            <Feed value={value} connection={connection} />
          ) : (
            loading && <Loading label="Connecting to live demo…" />
          )}
        </div>
      </div>
      <Confirm
        open={reset}
        onClose={() => setReset(false)}
        title="Reset live demonstration?"
        description="This clears demo customer sessions, issued demo vouchers, and live demo events. Campaign settings and synthetic historical data are preserved."
        accept="Reset live demo"
        danger
        pending={busy}
        onAccept={resetDemo}
      />
    </>
  );
}
const methodNames: Record<AccessMethod, string> = {
  phone: 'Phone number',
  email: 'Email',
  account: 'WiFi account',
  direct: 'Direct access',
};

function Preferences({ data, refresh }: ModuleProps) {
  const { user, hosted } = useAdmin();
  const [setting, setSetting] = useState<Settings>(data.settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const editable = user.role === 'Admin';
  const access = setting.access ?? defaultAccess;
  function toggleMethod(method: AccessMethod, enabled: boolean) {
    const methods = accessMethods.filter((key) =>
      key === method ? enabled : access.methods.includes(key),
    );
    if (!methods.length) return;
    const defaultMethod = methods.includes(access.defaultMethod) ? access.defaultMethod : methods[0];
    setSetting({ ...setting, access: { methods, defaultMethod } });
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await request('/api/settings', setting);
      await refresh();
      setMsg('Portal settings saved.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Title title="Settings" description="Choose how visitors sign in across all stores.">
        {editable && (
          <Button form="portal-settings" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save portal settings'}
          </Button>
        )}
      </Title>
      {error && <ErrorState message={error} />}{' '}
      {msg && (
        <div className="notice notice-success" role="status">
          {msg}
        </div>
      )}
      <div className="management-layout portal-management">
        <div className="management-main">
          <form
            className="management-main"
            id="portal-settings"
            onSubmit={save}
            onChange={() => {
              setMsg('');
              setError('');
            }}
          >
            <section className="panel padded">
              <h2>Customer portal</h2>
              <p>Enable at least one sign-in method. Visitors see the default first.</p>
              <fieldset className="access-settings" disabled={!editable || busy}>
                <legend className="sr-only">Sign-in methods</legend>
                <div className="access-row" aria-hidden="true">
                  <span>Method</span>
                  <span>Enabled</span>
                  <span>Default</span>
                </div>
                {accessMethods.map((method) => {
                  const enabled = access.methods.includes(method);
                  const name = methodNames[method];
                  return (
                    <div className="access-row" key={method}>
                      <label htmlFor={'enable-' + method}>{name}</label>
                      <label>
                        <input
                          id={'enable-' + method}
                          aria-label={'Enable ' + name}
                          type="checkbox"
                          checked={enabled}
                          disabled={enabled && access.methods.length === 1}
                          onChange={(event) => toggleMethod(method, event.target.checked)}
                        />
                      </label>
                      <label>
                        <input
                          type="radio"
                          name="default-method"
                          aria-label={'Default ' + name}
                          checked={access.defaultMethod === method}
                          disabled={!enabled}
                          onChange={() =>
                            setSetting({ ...setting, access: { ...access, defaultMethod: method } })
                          }
                        />
                      </label>
                    </div>
                  );
                })}
              </fieldset>
              <p>
                Direct access skips contact details. Visitors still accept the terms and privacy notice.
              </p>
            </section>
            <section className="panel padded stack">
              <h2>Portal text</h2>
              <Field label="Welcome headline">
                <input
                  value={setting.welcome}
                  onChange={(e) => setSetting({ ...setting, welcome: e.target.value })}
                  disabled={!editable}
                  required
                />
              </Field>
              <Field label="Connect button">
                <input
                  value={setting.cta}
                  onChange={(e) => setSetting({ ...setting, cta: e.target.value })}
                  disabled={!editable}
                  required
                />
              </Field>
              <Field label="Terms of service">
                <textarea
                  rows={4}
                  value={setting.terms}
                  onChange={(e) => setSetting({ ...setting, terms: e.target.value })}
                  disabled={!editable}
                />
              </Field>
              <Field label="Privacy notice">
                <textarea
                  rows={4}
                  value={setting.privacy}
                  onChange={(e) => setSetting({ ...setting, privacy: e.target.value })}
                  disabled={!editable}
                />
              </Field>
            </section>
          </form>
          {editable && (
            <section className="panel padded">
              <h2>Administrative audit log</h2>
              {data.audit.length ? (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Action</th>
                        <th>Actor</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.audit.map((a) => (
                        <tr key={a.id}>
                          <td>{a.action.replaceAll('_', ' ')}</td>
                          <td>{a.actor}</td>
                          <td>{date(a.at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="No administrative changes yet" />
              )}
            </section>
          )}
          <section className="panel padded integration-list">
            <h2>Integrations</h2>
            <p>
              {hosted
                ? 'MySQL workspace with server-managed staff access and live analytics.'
                : 'Shared local demo adapter.'}
            </p>
            {[
              'Captive portal gateway',
              'WiFi / RADIUS authorization',
              'Telkom SSO',
              'SMS OTP',
              'FamilyMart POS',
              'Sponsor verification',
            ].map((name, index) => (
              <div key={name}>
                <strong>{name}</strong>
                <Badge tone="neutral">{index < 2 || index === 3 ? 'Simulated' : 'Not connected'}</Badge>
              </div>
            ))}
          </section>
        </div>
        <MobilePreview data={data} settings={setting} initialScreen="consent" />
      </div>
    </>
  );
}
