'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Copy, Eye, Pause, Play, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, Confirm, Empty, ErrorState, Field, Title } from '@/components/ui/shared';
import { Button } from '@/components/ui/button';
import { errorText, request } from '@/lib/client';
import { bannerFormats, canEdit, gameNames, statuses, type Campaign, type Game } from '@/lib/model';
import { MobilePreview } from './portal-preview';
import { boardDefaults, type BoardSettings } from '@/lib/game-boards';
import { blankCampaign } from '@/lib/seed';
import type { Workspace } from '@/lib/overview';
import { useAdmin } from './shell';
import { useAnalytics } from './live';
import { format } from './analytics';
import { GameGlyph } from './game-glyph';

const day = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const schedule = (start: string, end: string) =>
  day.format(new Date(start)) + ' to ' + day.format(new Date(end));

export function Campaigns({
  data,
  id,
  refresh,
}: {
  data: Workspace;
  id?: string;
  refresh: () => Promise<Workspace | null>;
}) {
  const { user } = useAdmin();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(true);
  const [confirm, setConfirm] = useState<{
    id: string;
    operation: 'duplicate' | 'delete' | 'activate' | 'pause';
    name: string;
  } | null>(null);
  const writable = canEdit(user.role);
  const selected = data.campaigns.find((c) => c.id === id);
  const rows = data.campaigns.filter(
    (c) =>
      (!filter || c.status === filter) &&
      (c.name + ' ' + (data.sponsors.find((s) => s.id === c.sponsor)?.name ?? ''))
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(rows.length / 8));
  const currentPage = Math.min(page, pages);
  async function act() {
    if (!confirm) return;
    setError('');
    setPending(true);
    try {
      const result = await request<Campaign>('/api/campaign-action', confirm);
      await refresh();
      setNotice(
        'Campaign ' +
          { duplicate: 'duplicated', delete: 'deleted', activate: 'activated', pause: 'paused' }[
            confirm.operation
          ] +
          '.',
      );
      setConfirm(null);
      if (confirm.operation === 'delete' && id) router.push('/dashboard/campaigns');
      if (confirm.operation === 'duplicate') router.push('/dashboard/campaigns/' + result.id);
    } catch (e) {
      setError(errorText(e));
      setConfirm(null);
    } finally {
      setPending(false);
    }
  }
  if (editor || id === 'new')
    return writable ? (
      <Editor
        initial={selected ?? { ...blankCampaign(), sponsor: data.sponsors[0]?.id ?? '' }}
        data={data}
        onClose={() => {
          if (id === 'new') router.push('/dashboard/campaigns');
          else setEditor(false);
        }}
        onSave={async (campaign) => {
          await refresh();
          setEditor(false);
          setNotice('Campaign saved.');
          router.push('/dashboard/campaigns/' + campaign.id);
        }}
      />
    ) : (
      <Empty title="Campaign editing is unavailable for this role" />
    );
  const actions = (campaign: Campaign) => (
    <div className="row-actions">
      {id && (
        <Button variant="outline" onClick={() => setPreview(!preview)}>
          <Eye size={16} />
          {preview ? 'Hide preview' : 'Preview'}
        </Button>
      )}
      {writable && (
        <>
          {id && (
            <Button variant="outline" onClick={() => setEditor(true)}>
              Edit campaign
            </Button>
          )}
          <Button
            variant="outline"
            size={id ? 'default' : 'icon'}
            title="Duplicate campaign"
            aria-label={'Duplicate ' + campaign.name}
            onClick={() => setConfirm({ id: campaign.id, operation: 'duplicate', name: campaign.name })}
          >
            <Copy size={16} />
            {id && ' Duplicate'}
          </Button>
          <Button
            variant={id ? 'default' : 'outline'}
            size={id ? 'default' : 'icon'}
            title={campaign.status === 'Active' ? 'Pause campaign' : 'Activate campaign'}
            aria-label={(campaign.status === 'Active' ? 'Pause ' : 'Activate ') + campaign.name}
            onClick={() =>
              setConfirm({
                id: campaign.id,
                operation: campaign.status === 'Active' ? 'pause' : 'activate',
                name: campaign.name,
              })
            }
          >
            {campaign.status === 'Active' ? <Pause size={16} /> : <Play size={16} />}{' '}
            {id && (campaign.status === 'Active' ? 'Pause' : 'Activate')}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Delete campaign"
            aria-label={'Delete ' + campaign.name}
            onClick={() => setConfirm({ id: campaign.id, operation: 'delete', name: campaign.name })}
          >
            <Trash2 size={16} />
          </Button>
        </>
      )}
    </div>
  );
  return (
    <>
      {id && (
        <Link className="back-link" href="/dashboard/campaigns">
          <ArrowLeft size={16} /> All campaigns
        </Link>
      )}
      <Title
        title={id ? (selected?.name ?? 'Campaign unavailable') : 'Campaigns'}
        description={
          id
            ? (selected?.description ?? 'This campaign may have been removed.')
            : 'Manage sponsor experiences, targeting, creative, and rewards.'
        }
      >
        {selected
          ? actions(selected)
          : !id &&
            writable && (
              <Button asChild>
                <Link href="/dashboard/campaigns/new">
                  <Plus size={17} /> New campaign
                </Link>
              </Button>
            )}
      </Title>
      {notice && (
        <div className="notice notice-success" role="status">
          {notice}
        </div>
      )}
      {error && <ErrorState message={error} />}
      {id ? (
        selected ? (
          <CampaignDetail campaign={selected} data={data} preview={preview} />
        ) : (
          <Empty title="Campaign was not found" />
        )
      ) : (
        <section className="panel">
          <div className="list-toolbar">
            <label className="search-field">
              <Search size={17} />
              <input
                aria-label="Search campaigns"
                placeholder="Search campaigns"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <select
              aria-label="Campaign status"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </div>
          {rows.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Sponsor</th>
                    <th>Status</th>
                    <th>Target stores</th>
                    <th>Schedule</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice((currentPage - 1) * 8, currentPage * 8).map((campaign) => (
                    <tr key={campaign.id}>
                      <td>
                        <Link className="table-link" href={'/dashboard/campaigns/' + campaign.id}>
                          <GameGlyph game={campaign.game} />
                          <span>
                            {campaign.name}
                            <small>{gameNames[campaign.game]}</small>
                          </span>
                        </Link>
                      </td>
                      <td>{data.sponsors.find((s) => s.id === campaign.sponsor)?.name ?? '–'}</td>
                      <td>
                        <Badge>{campaign.status}</Badge>
                      </td>
                      <td>
                        {campaign.stores.length ? campaign.stores.length + ' selected' : 'All stores'}
                      </td>
                      <td>{schedule(campaign.start, campaign.end)}</td>
                      <td>{actions(campaign)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No matching campaigns">Change your search or create a campaign.</Empty>
          )}
          <div className="table-footer">
            <span>{rows.length} campaigns</span>
            <div>
              <Button
                variant="outline"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </Button>
              <span>
                {currentPage} / {pages}
              </span>
              <Button
                variant="outline"
                disabled={currentPage >= pages}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </section>
      )}
      <Confirm
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={
          confirm ? confirm.operation[0].toUpperCase() + confirm.operation.slice(1) + ' campaign?' : ''
        }
        description={
          confirm?.operation === 'activate'
            ? confirm.name + ' can be selected by eligible portal visitors during its campaign dates.'
            : confirm?.operation === 'delete'
              ? confirm.name +
                ' will be removed from the campaign list and active selection. Historical activity remains reportable.'
              : (confirm?.name ?? '')
        }
        accept={confirm?.operation === 'delete' ? 'Delete campaign' : 'Confirm'}
        pending={pending}
        onAccept={act}
        danger={confirm?.operation === 'delete'}
      />
    </>
  );
}
function CampaignDetail({
  campaign,
  data,
  preview,
}: {
  campaign: Campaign;
  data: Workspace;
  preview: boolean;
}) {
  const { value, loading } = useAnalytics({ store: '', days: 30, live: false });
  const row = value?.campaigns.find((c) => c.id === campaign.id);
  const sponsor = data.sponsors.find((s) => s.id === campaign.sponsor);
  return (
    <div className={preview ? 'management-layout portal-management' : 'management-main'}>
      <div className="management-main">
        <section className="panel padded">
          <div className="panel-header flush">
            <h2>Campaign details</h2>
            <Badge>{campaign.status}</Badge>
          </div>
          <dl className="detail-list">
            <div>
              <dt>Sponsor</dt>
              <dd>{sponsor?.name}</dd>
            </div>
            <div>
              <dt>Campaign type</dt>
              <dd>{campaign.type}</dd>
            </div>
            <div>
              <dt>Banner format</dt>
              <dd className="format-name">{campaign.bannerFormat ?? 'medium'}</dd>
            </div>
            <div>
              <dt>Schedule</dt>
              <dd>{schedule(campaign.start, campaign.end)}</dd>
            </div>
            <div>
              <dt>Priority</dt>
              <dd>{campaign.priority}</dd>
            </div>
            <div>
              <dt>Game</dt>
              <dd>{gameNames[campaign.game]}</dd>
            </div>
            <div>
              <dt>Target locations</dt>
              <dd>
                {campaign.stores.length
                  ? data.stores
                      .filter((s) => campaign.stores.includes(s.id))
                      .map((s) => s.name)
                      .join(', ')
                  : 'All active stores'}
              </dd>
            </div>
          </dl>
        </section>
        <section className="panel padded">
          <h2>Performance · last 30 days</h2>
          <div className="stat-breakdown">
            <span>
              Impressions<strong>{loading ? '…' : format(row?.impressions ?? 0)}</strong>
            </span>
            <span>
              Engagement<strong>{loading ? '…' : format(row?.engagement ?? 0)}</strong>
            </span>
            <span>
              Impression target<strong>{format(campaign.target)}</strong>
            </span>
          </div>
        </section>
      </div>
      {preview && (
        <MobilePreview
          key={campaign.id}
          data={data}
          campaign={campaign}
          initialScreen={campaign.bannerFormat === 'full' ? 'sponsor' : 'welcome'}
        />
      )}
    </div>
  );
}
function Editor({
  initial,
  data,
  onClose,
  onSave,
}: {
  initial: Campaign;
  data: Workspace;
  onClose: () => void;
  onSave: (c: Campaign) => void;
}) {
  const [campaign, setCampaign] = useState(initial);
  const boardSettings = campaign.boardSettings ?? boardDefaults;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const set = <K extends keyof Campaign>(key: K, value: Campaign[K]) =>
    setCampaign((c) => ({ ...c, [key]: value }));
  const setBoard = <K extends keyof BoardSettings>(key: K, value: BoardSettings[K]) =>
    set('boardSettings', { ...boardSettings, [key]: value });
  async function save(status = campaign.status) {
    setBusy(true);
    setError('');
    try {
      const next = await request<Campaign>('/api/campaign', { ...campaign, status });
      setPublishing(false);
      onSave(next);
    } catch (e) {
      setError(errorText(e));
      setPublishing(false);
    } finally {
      setBusy(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (campaign.status === 'Active') setPublishing(true);
    else void save();
  }
  return (
    <>
      <button className="back-link" onClick={onClose}>
        <ArrowLeft size={16} /> Back to campaigns
      </button>
      <Title
        title={initial.id ? 'Edit campaign' : 'Create campaign'}
        description="Configure sponsor creative, eligible stores, participation, and rewards."
      />
      {error && <ErrorState message={error} />}
      <div className="management-layout portal-management">
        <form className="management-main" onSubmit={submit}>
          <fieldset className="panel padded format-options">
            <legend>Banner format</legend>
            <div>
              {bannerFormats.map((format) => (
                <label key={format}>
                  <input
                    type="radio"
                    name="banner-format"
                    value={format}
                    checked={(campaign.bannerFormat ?? 'medium') === format}
                    onChange={() => set('bannerFormat', format)}
                  />
                  <span aria-hidden="true" className={'format-sample format-' + format} />
                  <span className="format-name">{format}</span>
                </label>
              ))}
            </div>
            <p>
              {campaign.bannerFormat === 'full'
                ? 'Full takes over the sponsor screen after sign-in.'
                : campaign.bannerFormat === 'small'
                  ? 'Small adds a compact sponsor strip above the connect button.'
                  : 'Medium shows a product card on the welcome screen.'}
            </p>
          </fieldset>
          <section className="panel padded">
            <h2>Campaign identity</h2>
            <div className="form-grid">
              <Field label="Campaign name">
                <input
                  required
                  maxLength={180}
                  value={campaign.name}
                  onChange={(e) => set('name', e.target.value)}
                />
              </Field>
              <Field label="Sponsor">
                <select
                  required
                  value={campaign.sponsor}
                  onChange={(e) => set('sponsor', e.target.value)}
                >
                  <option value="">Select sponsor</option>
                  {data.sponsors.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Description" wide>
                <textarea
                  value={campaign.description}
                  onChange={(e) => set('description', e.target.value)}
                />
              </Field>
              <Field label="Campaign type">
                <select value={campaign.type} onChange={(e) => set('type', e.target.value)}>
                  {['Video & game', 'Banner & game', 'Welcome sponsor', 'Voucher campaign'].map(
                    (kind) => (
                      <option key={kind}>{kind}</option>
                    ),
                  )}
                </select>
              </Field>
              <Field label="Status">
                <select
                  value={campaign.status}
                  onChange={(e) => set('status', e.target.value as Campaign['status'])}
                >
                  {statuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </Field>
            </div>
          </section>
          <section className="panel padded">
            <h2>Targeting & schedule</h2>
            <div className="form-grid">
              <Field label="Start date">
                <input
                  type="date"
                  required
                  value={campaign.start}
                  onChange={(e) => set('start', e.target.value)}
                />
              </Field>
              <Field label="End date">
                <input
                  type="date"
                  required
                  value={campaign.end}
                  onChange={(e) => set('end', e.target.value)}
                />
              </Field>
              <Field label="Priority" help="Higher priority wins among eligible campaigns.">
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={campaign.priority}
                  onChange={(e) => set('priority', Number(e.target.value))}
                />
              </Field>
              <Field label="Impression target">
                <input
                  type="number"
                  min={0}
                  value={campaign.target}
                  onChange={(e) => set('target', Number(e.target.value))}
                />
              </Field>
              <Field label="Maximum participation">
                <input
                  type="number"
                  min={1}
                  value={campaign.maxParticipants}
                  onChange={(e) => set('maxParticipants', Number(e.target.value))}
                />
              </Field>
            </div>
            <fieldset className="store-checks">
              <legend>Target stores · No selection targets all active stores</legend>
              {data.stores.map((s) => (
                <label className="check" key={s.id}>
                  <input
                    type="checkbox"
                    checked={campaign.stores.includes(s.id)}
                    onChange={(e) =>
                      set(
                        'stores',
                        e.target.checked
                          ? [...campaign.stores, s.id]
                          : campaign.stores.filter((id) => id !== s.id),
                      )
                    }
                  />
                  {s.name}
                </label>
              ))}
            </fieldset>
          </section>
          <section className="panel padded">
            <h2>Sponsored creative</h2>
            <div className="form-grid">
              <Field label="Banner image URL">
                <input
                  value={campaign.banner}
                  onChange={(e) => set('banner', e.target.value)}
                  list="campaign-images"
                />
              </Field>
              <Field label="Sponsored video URL">
                <input
                  value={campaign.video}
                  onChange={(e) => set('video', e.target.value)}
                  list="campaign-videos"
                />
              </Field>
              <datalist id="campaign-images">
                {data.assets
                  .filter((a) => a.kind === 'image')
                  .map((a) => (
                    <option key={a.id} value={a.url}>
                      {a.name}
                    </option>
                  ))}
              </datalist>
              <datalist id="campaign-videos">
                {data.assets
                  .filter((a) => a.kind === 'video')
                  .map((a) => (
                    <option key={a.id} value={a.url}>
                      {a.name}
                    </option>
                  ))}
              </datalist>
              <Field label="Content duration (seconds)">
                <input
                  type="number"
                  required
                  min={5}
                  max={15}
                  value={campaign.seconds}
                  onChange={(e) => set('seconds', Number(e.target.value))}
                />
              </Field>
              <Field label="Portal game button">
                <input required value={campaign.cta} onChange={(e) => set('cta', e.target.value)} />
              </Field>
            </div>
          </section>
          <section className="panel padded">
            <h2>Game & eligibility</h2>
            <div className="form-grid">
              <Field label="Game type">
                <select value={campaign.game} onChange={(e) => set('game', e.target.value as Game)}>
                  {Object.entries(gameNames).map(([value, name]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
              {['quiz', 'guess'].includes(campaign.game) && (
                <Field label="Minimum correct answers">
                  <input
                    type="number"
                    required
                    min={0}
                    max={campaign.questions.length}
                    value={campaign.minScore}
                    onChange={(e) => set('minScore', Number(e.target.value))}
                  />
                </Field>
              )}
              {campaign.game === 'memory' && (
                <>
                  <Field label="Maximum pair attempts" help="Flipping two cards counts as one attempt.">
                    <input
                      type="number"
                      required
                      min={8}
                      max={48}
                      value={boardSettings.memoryMaxMoves}
                      onChange={(event) => setBoard('memoryMaxMoves', Number(event.target.value))}
                    />
                  </Field>
                  <Field
                    label="Sponsor card images"
                    help="Optional, one image URL per line. Empty positions use the built-in symbols."
                    wide
                  >
                    <textarea
                      rows={4}
                      value={boardSettings.memoryImages.join('\n')}
                      onChange={(event) => setBoard('memoryImages', event.target.value.split('\n'))}
                    />
                  </Field>
                </>
              )}
              {campaign.game === 'puzzle' && (
                <>
                  <Field label="Maximum puzzle moves">
                    <input
                      type="number"
                      required
                      min={4}
                      max={80}
                      value={boardSettings.puzzleMaxMoves}
                      onChange={(event) => setBoard('puzzleMaxMoves', Number(event.target.value))}
                    />
                  </Field>
                  <Field
                    label="Puzzle shuffle steps"
                    help="The initial shuffle uses legal moves within the move limit."
                  >
                    <input
                      type="number"
                      required
                      min={4}
                      max={Math.min(30, boardSettings.puzzleMaxMoves)}
                      value={boardSettings.puzzleShuffleMoves}
                      onChange={(event) => setBoard('puzzleShuffleMoves', Number(event.target.value))}
                    />
                  </Field>
                  <Field label="Puzzle image URL" help="Leave blank to use the campaign banner.">
                    <input
                      list="campaign-images"
                      value={boardSettings.puzzleImage}
                      onChange={(event) => setBoard('puzzleImage', event.target.value)}
                    />
                  </Field>
                </>
              )}
            </div>
            {['spin', 'scratch'].includes(campaign.game) && (
              <div className="subform">
                <h3>{campaign.game === 'scratch' ? 'Scratch card prizes' : 'Wheel segments'}</h3>
                {campaign.prizes.map((prize, index) => (
                  <div className="inline-fields" key={index}>
                    <Field label={campaign.game === 'scratch' ? 'Prize label' : 'Segment label'}>
                      <input
                        required
                        value={prize.label}
                        onChange={(e) =>
                          set(
                            'prizes',
                            campaign.prizes.map((p, i) =>
                              i === index ? { ...p, label: e.target.value } : p,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="Reward value">
                      <input
                        type="number"
                        min={0}
                        value={prize.value}
                        onChange={(e) =>
                          set(
                            'prizes',
                            campaign.prizes.map((p, i) =>
                              i === index ? { ...p, value: Number(e.target.value) } : p,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="Relative weight">
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        value={prize.weight}
                        onChange={(e) =>
                          set(
                            'prizes',
                            campaign.prizes.map((p, i) =>
                              i === index ? { ...p, weight: Number(e.target.value) } : p,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Button
                      variant="ghost"
                      size="icon"
                      type="button"
                      aria-label="Remove prize"
                      disabled={campaign.prizes.length <= (campaign.game === 'scratch' ? 1 : 2)}
                      onClick={() =>
                        set(
                          'prizes',
                          campaign.prizes.filter((_, i) => i !== index),
                        )
                      }
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                ))}
                <Button
                  variant="outline"
                  type="button"
                  disabled={campaign.prizes.length >= 10}
                  onClick={() =>
                    set('prizes', [...campaign.prizes, { label: '', value: 0, weight: 10 }])
                  }
                >
                  <Plus size={16} /> {campaign.game === 'scratch' ? 'Add prize' : 'Add segment'}
                </Button>
              </div>
            )}
            {['quiz', 'guess'].includes(campaign.game) && (
              <div className="subform">
                <h3>Questions</h3>
                {campaign.questions.map((question, index) => {
                  const change = (patch: Partial<Campaign['questions'][number]>) =>
                    set(
                      'questions',
                      campaign.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)),
                    );
                  return (
                    <fieldset className="question-fields form-grid" key={index}>
                      <legend>Question {index + 1}</legend>
                      <Field label="Prompt" wide>
                        <input
                          required
                          value={question.prompt}
                          onChange={(e) => change({ prompt: e.target.value })}
                        />
                      </Field>
                      <Field label="Answers (one per line)" wide>
                        <textarea
                          required
                          value={question.options.join('\n')}
                          onChange={(e) => change({ options: e.target.value.split('\n') })}
                        />
                      </Field>
                      <Field label="Correct answer">
                        <select
                          value={question.correct}
                          onChange={(e) => change({ correct: Number(e.target.value) })}
                        >
                          {question.options.map((option, i) => (
                            <option key={i} value={i}>
                              {option || 'Answer ' + (i + 1)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Hint">
                        <input
                          value={question.hint}
                          onChange={(e) => change({ hint: e.target.value })}
                        />
                      </Field>
                      <Field label="Product image URL">
                        <input
                          list="campaign-images"
                          value={question.image}
                          onChange={(e) => change({ image: e.target.value })}
                        />
                      </Field>
                      <Button
                        variant="ghost"
                        type="button"
                        disabled={campaign.questions.length <= 1}
                        onClick={() =>
                          set(
                            'questions',
                            campaign.questions.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <Trash2 size={16} /> Remove question
                      </Button>
                    </fieldset>
                  );
                })}
                <Button
                  variant="outline"
                  type="button"
                  disabled={campaign.questions.length >= 20}
                  onClick={() =>
                    set('questions', [
                      ...campaign.questions,
                      { prompt: '', options: ['', ''], correct: 0, hint: '', image: '' },
                    ])
                  }
                >
                  <Plus size={16} /> Add question
                </Button>
              </div>
            )}
          </section>
          <section className="panel padded">
            <h2>Voucher reward</h2>
            <div className="form-grid">
              <Field label="Voucher name">
                <input
                  required
                  value={campaign.rewardName}
                  onChange={(e) => set('rewardName', e.target.value)}
                />
              </Field>
              <Field label="Reward type">
                <select value={campaign.rewardType} onChange={(e) => set('rewardType', e.target.value)}>
                  {['Fixed discount', 'Percentage discount', 'Free item'].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </Field>
              <Field label="Quiz / guess reward amount">
                <input
                  type="number"
                  min={0}
                  value={campaign.amount}
                  onChange={(e) => set('amount', Number(e.target.value))}
                />
              </Field>
              <Field label="Voucher inventory">
                <input
                  type="number"
                  min={0}
                  value={campaign.quantity}
                  onChange={(e) => set('quantity', Number(e.target.value))}
                />
              </Field>
              <Field label="Validity (days)">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={campaign.validity}
                  onChange={(e) => set('validity', Number(e.target.value))}
                />
              </Field>
              <Field label="Terms and conditions" wide>
                <textarea value={campaign.terms} onChange={(e) => set('terms', e.target.value)} />
              </Field>
            </div>
          </section>
          <section className="panel padded">
            <h2>Social links</h2>
            <div className="subform">
              {campaign.social.map((link, index) => (
                <div key={index} className="inline-fields">
                  <Field label="Link label">
                    <input
                      required
                      value={link.label}
                      placeholder="Instagram"
                      onChange={(e) =>
                        set(
                          'social',
                          campaign.social.map((l, i) =>
                            i === index ? { ...l, label: e.target.value } : l,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Field label="URL">
                    <input
                      type="url"
                      required
                      value={link.url}
                      onChange={(e) =>
                        set(
                          'social',
                          campaign.social.map((l, i) =>
                            i === index ? { ...l, url: e.target.value } : l,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Button
                    size="icon"
                    variant="ghost"
                    type="button"
                    aria-label="Remove link"
                    onClick={() =>
                      set(
                        'social',
                        campaign.social.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                type="button"
                disabled={campaign.social.length >= 10}
                onClick={() => set('social', [...campaign.social, { label: '', url: '' }])}
              >
                <Plus size={16} /> Add link
              </Button>
            </div>
          </section>
          <div className="row-buttons">
            <Button variant="outline" type="button" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy
                ? 'Saving…'
                : campaign.status === 'Draft'
                  ? 'Save draft'
                  : campaign.status === 'Active'
                    ? 'Publish campaign'
                    : 'Save campaign'}
              <ArrowRight size={16} />
            </Button>
          </div>
        </form>
        <MobilePreview
          key={campaign.bannerFormat ?? 'medium'}
          data={data}
          campaign={campaign}
          initialScreen={campaign.bannerFormat === 'full' ? 'sponsor' : 'welcome'}
        />
      </div>
      <Confirm
        open={publishing}
        onClose={() => setPublishing(false)}
        title="Publish campaign?"
        description="Eligible portals can receive this campaign during the scheduled period."
        accept="Publish"
        pending={busy}
        onAccept={() => save('Active')}
      />
    </>
  );
}
