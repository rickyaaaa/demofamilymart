'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Check,
  ChevronRight,
  CircleHelp,
  Coffee,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  Gift,
  Globe,
  MapPin,
  Ticket,
  Wifi,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import JsBarcode from 'jsbarcode';
import { Brand, ErrorState, Loading, Qr } from '@/components/ui/shared';
import { Button } from '@/components/ui/button';
import { errorText, request } from '@/lib/client';
import {
  defaultAccess,
  defaultProfile,
  gameNames,
  genders,
  rupiah,
  type AccessMethod,
  type BannerFormat,
  type Game,
} from '@/lib/model';
import { type BoardMove } from '@/lib/game-boards';
import { MemoryGame, PuzzleGame, ScratchCard } from './mini-games';
import type { PortalData } from '@/lib/journey';

type Phase =
  'welcome' | 'consent' | 'sponsor' | 'connected' | 'games' | 'play' | 'social' | 'reward' | 'done';
type StageData = NonNullable<PortalData['campaign']>;
export type PreviewScreen = 'welcome' | 'consent' | 'sponsor' | 'connected';
const phaseFrom = (data: PortalData): Phase =>
  data.voucher
    ? 'reward'
    : data.session?.ended
      ? 'done'
      : data.session?.result
        ? 'play'
        : data.session?.gameStarted
          ? 'play'
          : data.session?.connected
            ? 'connected'
            : data.session?.consent
              ? 'sponsor'
              : 'welcome';
const gameHeading: Record<Game, string> = {
  spin: 'Putar roda hadiah',
  quiz: 'Kuis sponsor',
  guess: 'Tebak produknya',
  scratch: 'Gosok kartu hadiah',
  memory: 'Temukan kartu pasangan',
  puzzle: 'Susun gambar sponsor',
};
const gameHint = {
  spin: 'Putar sekali untuk mengetahui hadiahnya.',
  scratch: 'Gosok panel atau pilih Ungkap hadiah untuk membuka hasilnya.',
  memory: 'Cocokkan kedelapan pasangan sebelum langkah habis.',
  puzzle: 'Geser keping ke ruang kosong sampai gambar tersusun.',
};
const colors = ['#00783f', '#0074c8', '#006963', '#a65c00', '#465ea1', '#7b385d'];
const localDate = (value: string) =>
  new Date(value).toLocaleDateString('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });
function amount(v: NonNullable<PortalData['voucher']>) {
  return v.rewardType === 'Free item'
    ? 'Produk gratis'
    : v.rewardType === 'Percentage discount'
      ? v.value + '%'
      : rupiah(v.value);
}
function Barcode({ code }: { code: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (ref.current)
      JsBarcode(ref.current, code, {
        format: 'CODE128',
        displayValue: false,
        height: 37,
        width: 1.35,
        margin: 6,
      });
  }, [code]);
  return <svg ref={ref} role="img" aria-label={'Barcode voucher ' + code} />;
}
function Creative({
  campaign,
  sponsor,
  format = 'medium',
}: {
  campaign: StageData;
  sponsor: PortalData['sponsor'];
  format?: BannerFormat;
}) {
  const name = sponsor?.name || 'Sponsor demo';
  const headline = campaign.name === 'Kopi Loka Spin & Win' ? 'Putar roda, raih hadiah' : campaign.name;
  return (
    <div className={'portal-creative portal-creative--' + format}>
      {campaign.banner && (
        <img className="portal-creative-photo" src={campaign.banner} alt="" width={768} height={512} />
      )}
      <div className="portal-creative-copy">
        {sponsor?.logo && format !== 'small' ? (
          <img alt={name} className="sponsor-logo" src={sponsor.logo} width={70} height={40} />
        ) : (
          <strong>Sponsor · {name}</strong>
        )}
        <span>{headline}</span>
      </div>
    </div>
  );
}

const methodLabels: Record<AccessMethod, string> = {
  phone: 'No. HP',
  email: 'Email',
  account: 'Akun WiFi',
  password: 'Password',
  survey: 'Survei',
  profile: 'Profil',
  direct: 'Langsung',
};
const emptyProfile = { name: '', email: '', birthdate: '', gender: '', city: '' };
const normalizePhone = (value: string) => value.replace(/[\s-]/g, '').replace(/^(\+62|62|0)/, '');

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="portal-password-field">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
      <button
        type="button"
        aria-label={visible ? 'Sembunyikan password' : 'Lihat password'}
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
function ChoiceGroup({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly string[];
  value: number | undefined;
  onChange: (index: number) => void;
}) {
  return (
    <fieldset className="portal-choice">
      <legend>{legend}</legend>
      <div>
        {options.map((option, index) => (
          <label key={option + index}>
            <input type="radio" name={name} checked={value === index} onChange={() => onChange(index)} />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function AccountFields() {
  const [visible, setVisible] = useState(false);
  return (
    <div className="portal-account-fields">
      <label className="field">
        <span>Username WiFi</span>
        <input
          type="text"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Username contoh"
          required
          pattern=".*\S.*"
        />
      </label>
      <div className="field">
        <label htmlFor="portal-demo-password">Password WiFi</label>
        <div className="portal-password-field">
          <input
            id="portal-demo-password"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Password contoh"
            required
            pattern=".*\S.*"
          />
          <button
            type="button"
            aria-label={visible ? 'Sembunyikan password' : 'Lihat password'}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
function Wheel({ campaign, rotate, moving }: { campaign: StageData; rotate: number; moving: boolean }) {
  const reduced = useReducedMotion();
  const step = 360 / campaign.prizes.length;
  const stops = campaign.prizes
    .map(
      (_, index) =>
        colors[index % colors.length] + ' ' + index * step + 'deg ' + (index + 1) * step + 'deg',
    )
    .join(',');
  return (
    <div className="wheel-wrap" aria-label="Roda hadiah">
      <div className="wheel-pointer" />
      <motion.div
        className="wheel"
        animate={{ rotate }}
        transition={{ duration: reduced ? 0 : moving ? 2.65 : 0, ease: [0.12, 0.61, 0.13, 1] }}
        style={{ background: 'conic-gradient(from -' + step / 2 + 'deg,' + stops + ')' }}
      >
        {campaign.prizes.map((prize, index) => (
          <span key={index} style={{ transform: 'rotate(' + index * step + 'deg)' }}>
            <b>{prize.label}</b>
          </span>
        ))}
        <div className="wheel-hub">
          <Gift size={24} />
        </div>
      </motion.div>
    </div>
  );
}
export function Portal({
  store,
  via,
  preview,
  banner,
  formDemo = false,
  draft,
}: {
  store: string;
  via: string;
  preview?: string;
  banner?: BannerFormat;
  formDemo?: boolean;
  draft?: { data: PortalData; screen: PreviewScreen; navigate: (screen: PreviewScreen) => void };
}) {
  const [liveData, setData] = useState<PortalData | null>(null);
  const [livePhase, setPhase] = useState<Phase>('welcome');
  const data = draft?.data ?? liveData;
  const phase = draft?.screen ?? livePhase;
  const navigate = draft?.navigate ?? setPhase;
  const isolated = Boolean(draft || preview || formDemo || banner);
  const [previewStart, setPreviewStart] = useState(0);
  const [chosenMethod, setChosenMethod] = useState<AccessMethod>();
  const access = data?.settings.access ?? defaultAccess;
  const method =
    chosenMethod && access.methods.includes(chosenMethod) ? chosenMethod : access.defaultMethod;
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState(0);
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [phone, setPhone] = useState('');
  const [venuePassword, setVenuePassword] = useState('');
  const [surveyAnswers, setSurveyAnswers] = useState<number[]>([]);
  const [profile, setProfile] = useState(emptyProfile);
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<{ sentTo: string; demoCode: string } | null>(null);
  const [legal, setLegal] = useState<'terms' | 'privacy' | null>(null);
  const [now, setNow] = useState(0);
  const [rotate, setRotate] = useState(0);
  const [moving, setMoving] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [revealAnswer, setRevealAnswer] = useState(false);
  const reduce = useReducedMotion();
  const firstVideo = useRef(false);
  const awaiting = useRef(false);
  const impressionRequest = useRef(false);
  const send = useCallback(
    async (step: string, values: Record<string, unknown> = {}) => {
      if (isolated) throw new Error('Sesi pratinjau hanya berjalan di perangkat ini.');
      return request<PortalData>('/api/journey', { store, step, ...values });
    },
    [store, isolated],
  );
  useEffect(() => {
    if (draft) return;
    let current = true;
    async function boot() {
      try {
        const path =
          '/api/portal?store=' +
          encodeURIComponent(store) +
          (preview ? '&preview=' + encodeURIComponent(preview) : '');
        let value = await request<PortalData>(path);
        if (isolated) value = { ...value, session: null, voucher: null };
        else if (!value.session) value = await send('open', { via });
        if (!current) return;
        setData(value);
        setPhase(formDemo ? 'consent' : phaseFrom(value));
      } catch (e) {
        if (current) setError(errorText(e));
      }
    }
    void boot();
    return () => {
      current = false;
    };
  }, [store, preview, via, send, retry, formDemo, isolated, draft]);
  const pendingVoucherCode = data?.voucher?.status === 'Claimed' ? data.voucher.code : null;
  useEffect(() => {
    if (phase !== 'reward' || !pendingVoucherCode || isolated) return;
    let current = true;
    const timer = setInterval(async () => {
      try {
        const next = await request<PortalData>('/api/portal?store=' + encodeURIComponent(store));
        if (current && next.voucher?.code === pendingVoucherCode) {
          setData((previous) =>
            previous?.voucher?.code === pendingVoucherCode
              ? { ...previous, voucher: next.voucher }
              : previous,
          );
        }
      } catch {}
    }, 2500);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [phase, pendingVoucherCode, isolated, store]);
  useEffect(() => {
    if (phase !== 'sponsor' || (!isolated && !data?.session?.impression)) return;
    if (isolated) setPreviewStart(Date.now());
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 125);
    return () => clearInterval(timer);
  }, [phase, isolated, data?.session?.impression]);
  useEffect(() => {
    if (
      isolated ||
      phase !== 'sponsor' ||
      !data?.session?.consent ||
      data.session.impression ||
      !data.campaign ||
      impressionRequest.current
    )
      return;
    impressionRequest.current = true;
    let alive = true;
    send('impression')
      .then((result) => {
        if (alive) setData(result);
      })
      .catch((e) => {
        if (alive) setError(errorText(e));
      })
      .finally(() => {
        impressionRequest.current = false;
      });
    return () => {
      alive = false;
    };
  }, [phase, data, send, isolated]);
  const campaign = data?.campaign;
  const seconds = campaign?.seconds ?? 0;
  const started = isolated
    ? previewStart
    : data?.session?.impression && Date.parse(data.session.impression);
  const expires = (started || 0) + seconds * 1000;
  const remaining = campaign
    ? now && started
      ? Math.max(0, Math.ceil((expires - now) / 1000))
      : seconds
    : 0;
  const update = async (step: string, next?: Phase, values: Record<string, unknown> = {}) => {
    if (awaiting.current) return null;
    awaiting.current = true;
    setError('');
    setPending(true);
    try {
      const result = await send(step, values);
      setData(result);
      if (next) setPhase(next);
      return result;
    } catch (e) {
      setError(errorText(e));
      return null;
    } finally {
      awaiting.current = false;
      setPending(false);
    }
  };
  const survey = access.survey ?? [];
  const profileSettings = access.profile ?? defaultProfile;
  const asks = (field: string) => profileSettings.fields.includes(field as never);
  const needsOtp = method === 'profile' && profileSettings.otp && asks('phone');
  const otpInfo = isolated ? previewOtp : data?.session?.otp;
  async function requestOtp() {
    const normalized = normalizePhone(phone);
    if (!/^8\d{8,11}$/.test(normalized)) {
      setError('Masukkan 9–12 digit yang dimulai dengan 8.');
      return;
    }
    setError('');
    if (isolated) {
      setPreviewOtp({
        sentTo: '+62 ••• ' + normalized.slice(-4),
        demoCode: String(100000 + Math.floor(Math.random() * 900000)),
      });
      return;
    }
    await update('otp', undefined, { phone: normalized });
  }
  function accessProblem(normalized: string) {
    const usesPhone = method === 'phone' || (method === 'profile' && asks('phone'));
    if (usesPhone && !/^8\d{8,11}$/.test(normalized))
      return 'Masukkan 9–12 digit yang dimulai dengan 8.';
    if (method === 'password' && !venuePassword.trim()) return 'Masukkan password WiFi.';
    if (method === 'survey' && survey.some((_, index) => surveyAnswers[index] === undefined))
      return 'Jawab semua pertanyaan survei.';
    if (method === 'profile') {
      if (asks('name') && !profile.name.trim()) return 'Isi nama Anda.';
      if (asks('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim()))
        return 'Alamat email tidak valid.';
      if (asks('birthdate') && !profile.birthdate) return 'Isi tanggal lahir.';
      if (asks('gender') && !profile.gender) return 'Pilih jenis kelamin.';
      if (asks('city') && !profile.city.trim()) return 'Isi kota Anda.';
      if (needsOtp && !otpInfo) return 'Kirim kode verifikasi ke nomor Anda.';
      if (needsOtp && !/^\d{6}$/.test(otpCode)) return 'Masukkan 6 digit kode verifikasi.';
      if (needsOtp && isolated && otpCode !== previewOtp?.demoCode) return 'Kode verifikasi salah.';
    }
    return '';
  }
  async function submitConsent(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizePhone(phone);
    const problem = accessProblem(normalized);
    if (problem) {
      setError(problem);
      return;
    }
    if (!terms || !privacy) {
      setError('Setujui syarat penggunaan dan kebijakan privasi.');
      return;
    }
    if (isolated) {
      setError('');
      navigate(campaign ? 'sponsor' : 'connected');
      return;
    }
    const profileValues = Object.fromEntries(
      Object.entries(profile)
        .filter(([field]) => asks(field))
        .map(([field, value]) => [field, value.trim()]),
    );
    const result = await update('consent', 'sponsor', {
      method,
      phone: method === 'phone' || (method === 'profile' && asks('phone')) ? normalized : undefined,
      password: method === 'password' ? venuePassword : undefined,
      survey: method === 'survey' ? surveyAnswers : undefined,
      profile: method === 'profile' ? profileValues : undefined,
      otp: needsOtp ? otpCode : undefined,
      terms,
      privacy,
      marketing,
    });
    if (result && !result.campaign) await update('connect', 'connected');
  }
  async function claim() {
    if (!campaign || moving || pending) return;
    const result = await update('claim');
    if (!result) return;
    if (campaign.game === 'spin') {
      const idx = result.session?.result?.segment ?? 0;
      setMoving(true);
      setRotate(1440 + ((360 - (idx * 360) / campaign.prizes.length) % 360));
      await new Promise((resolve) => setTimeout(resolve, reduce ? 30 : 2650));
      setMoving(false);
    }
    if (result.voucher) setPhase(campaign.social.length ? 'social' : 'reward');
  }
  async function playMove({ step, ...move }: BoardMove) {
    const result = await update(step, undefined, move);
    if (result?.voucher) setPhase(campaign?.social.length ? 'social' : 'reward');
  }
  function socialClick(index: number, url: string) {
    if (pending) return;
    window.open(url, '_blank', 'noopener,noreferrer');
    void update('social', undefined, { index });
  }
  async function saveVoucher() {
    if (!data?.voucher) return;
    try {
      const text = [
        data.voucher.title,
        amount(data.voucher),
        'Kode ' + data.voucher.code,
        'Berlaku sampai ' + localDate(data.voucher.expires),
        data.voucher.terms,
      ].join('\n');
      const file = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = data.voucher.code + '.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setCopied(true);
    } catch (e) {
      setError(errorText(e));
    }
  }
  const phoneInput = (
    <>
      <div className="portal-number-label">
        <label htmlFor="portal-phone">Nomor ponsel</label>
        <button
          className="sample-number"
          type="button"
          onClick={() =>
            setPhone('812000' + String(Math.floor(Math.random() * 100000)).padStart(5, '0'))
          }
        >
          Isi nomor contoh
        </button>
      </div>
      <span className="phone-field">
        <strong>+62</strong>
        <input
          id="portal-phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="812 0000 0001"
          required
        />
      </span>
      <p className="portal-hint">Pakai nomor contoh untuk mencoba simulasi.</p>
    </>
  );
  const step = ['welcome', 'consent', 'sponsor'].indexOf(phase) + 1;
  const gameResult = data?.session?.result;
  const board = data?.session?.board;
  const quizGame = campaign?.game === 'quiz' || campaign?.game === 'guess';
  const sponsorName = data?.sponsor?.name ?? 'Sponsor demo';
  const gameFailures = {
    moves: 'Batas langkah tercapai sebelum permainan selesai.',
    stock: 'Stok voucher kampanye sudah habis.',
    'no-prize': 'Kartu ini belum berisi hadiah.',
    score: 'Skor belum memenuhi syarat untuk mendapatkan voucher.',
  };
  const answers = data?.session?.answers ?? [];
  const visibleIndex = revealAnswer ? answers.length - 1 : answers.length;
  const question = campaign?.questions[Math.max(0, visibleIndex)];
  const answerState = revealAnswer ? answers.at(-1) : undefined;
  const voucher = data?.voucher;
  const format = banner ?? campaign?.bannerFormat ?? 'medium';
  const fullSponsor = format === 'full' && Boolean(campaign);
  const showStorefront = ['welcome', 'consent', 'connected', 'done'].includes(phase);
  const immersive = phase === 'sponsor' && fullSponsor;
  const storeLabel = data && (
    <div className="portal-store">
      <MapPin size={16} aria-hidden="true" />
      {data.store.name}
    </div>
  );
  return (
    <main className={'portal-page ' + (draft || preview ? 'preview-portal' : '')} lang="id">
      <div className="portal-shell" data-phase={phase}>
        <header className={'portal-header' + (showStorefront ? ' portal-storefront' : '')}>
          {showStorefront && (
            <img
              className="portal-storefront-photo"
              src="/creative/familymart-storefront-front-768.webp"
              alt=""
              width={768}
              height={512}
              fetchPriority="high"
            />
          )}
          <div className="portal-topline">
            {phase === 'consent' ? (
              <button
                className="portal-return"
                aria-label="Kembali"
                disabled={pending}
                onClick={() => {
                  setError('');
                  navigate('welcome');
                }}
              >
                <ArrowLeft size={22} />
              </button>
            ) : (
              <Brand compact light={showStorefront || immersive} link={!isolated} />
            )}
            <div className="portal-demo">
              {isolated ? 'Pratinjau demo' : 'Demo tidak resmi'}
              {step > 0 && (
                <div className="portal-progress" role="img" aria-label={`Langkah ${step} dari 3`}>
                  {[1, 2, 3].map((index) => (
                    <span key={index} data-active={index <= step} />
                  ))}
                </div>
              )}
            </div>
          </div>
          {!showStorefront && !immersive && storeLabel}
        </header>
        <section className="portal-body">
          {error && phase !== 'consent' && <ErrorState message={error} />}
          {!data &&
            (!error ? (
              <div className="portal-loading">
                <Loading label="Membuka portal…" />
              </div>
            ) : (
              <Button
                variant="green"
                onClick={() => {
                  setError('');
                  setRetry(retry + 1);
                }}
              >
                Coba lagi
              </Button>
            ))}
          {data && phase === 'welcome' && (
            <>
              <div className="portal-intro">
                <span className="portal-signal">
                  <Wifi size={33} strokeWidth={2.35} />
                </span>
                <h1>
                  {data.settings.welcome === 'WiFi gratis di FamilyMart' ? (
                    <>
                      WiFi gratis <span>di FamilyMart</span>
                    </>
                  ) : (
                    data.settings.welcome
                  )}
                </h1>
                {storeLabel}
              </div>
              {campaign && !fullSponsor && (
                <Creative campaign={campaign} sponsor={data.sponsor} format={format} />
              )}
              <div className="portal-actions">
                <Button size="lg" variant="green" onClick={() => navigate('consent')}>
                  {data.settings.cta}
                  <ArrowRight size={20} />
                </Button>
                <span className="portal-legal">
                  <button onClick={() => setLegal('terms')}>Syarat penggunaan</button>
                  <span>·</span>
                  <button onClick={() => setLegal('privacy')}>Kebijakan privasi</button>
                </span>
              </div>
            </>
          )}
          {data && phase === 'consent' && (
            <>
              <div className="portal-access-heading">
                <h1>Masuk ke WiFi</h1>
                {storeLabel}
              </div>
              {access.methods.length > 1 && (
                <fieldset className="portal-access-options" disabled={pending}>
                  <legend className="sr-only">Metode masuk</legend>
                  {access.methods.map((value) => (
                    <label key={value}>
                      <input
                        name="access-method"
                        type="radio"
                        value={value}
                        checked={method === value}
                        onChange={() => {
                          setChosenMethod(value);
                          setError('');
                        }}
                      />
                      {methodLabels[value]}
                    </label>
                  ))}
                </fieldset>
              )}
              <form className="portal-access-form" onSubmit={submitConsent} autoComplete="off">
                {method === 'phone' && phoneInput}
                {method === 'email' && (
                  <label className="field">
                    <span>Alamat email</span>
                    <input type="email" placeholder="nama@contoh.id" required />
                  </label>
                )}
                {method === 'account' && <AccountFields />}
                {method === 'password' && (
                  <div className="field">
                    <label htmlFor="portal-venue-password">Password WiFi</label>
                    <PasswordInput
                      id="portal-venue-password"
                      value={venuePassword}
                      onChange={setVenuePassword}
                      placeholder="Password gerai"
                    />
                  </div>
                )}
                {method === 'survey' &&
                  survey.map((question, index) => (
                    <ChoiceGroup
                      key={question.prompt + index}
                      legend={question.prompt}
                      name={'survey-' + index}
                      options={question.options}
                      value={surveyAnswers[index]}
                      onChange={(answer) => {
                        const next = [...surveyAnswers];
                        next[index] = answer;
                        setSurveyAnswers(next);
                      }}
                    />
                  ))}
                {method === 'profile' && (
                  <>
                    {asks('name') && (
                      <label className="field">
                        <span>Nama</span>
                        <input
                          value={profile.name}
                          onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                          placeholder="Nama contoh"
                          autoComplete="off"
                          required
                        />
                      </label>
                    )}
                    {asks('phone') && phoneInput}
                    {needsOtp && (
                      <div className="portal-otp">
                        <Button type="button" variant="outline" onClick={requestOtp} disabled={pending}>
                          {otpInfo ? 'Kirim ulang kode' : 'Kirim kode SMS'}
                        </Button>
                        {otpInfo && (
                          <>
                            <p className="portal-sms" role="status">
                              SMS simulasi ke {otpInfo.sentTo}. Kode Anda{' '}
                              <strong>{otpInfo.demoCode}</strong>
                            </p>
                            <label className="field">
                              <span>Kode verifikasi</span>
                              <input
                                value={otpCode}
                                onChange={(e) =>
                                  setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                                }
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                placeholder="6 digit"
                                required
                              />
                            </label>
                          </>
                        )}
                      </div>
                    )}
                    {asks('email') && (
                      <label className="field">
                        <span>Alamat email</span>
                        <input
                          type="email"
                          value={profile.email}
                          onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                          placeholder="nama@contoh.id"
                          required
                        />
                      </label>
                    )}
                    {asks('birthdate') && (
                      <label className="field">
                        <span>Tanggal lahir</span>
                        <input
                          type="date"
                          value={profile.birthdate}
                          max={new Date().toISOString().slice(0, 10)}
                          onChange={(e) => setProfile({ ...profile, birthdate: e.target.value })}
                          required
                        />
                      </label>
                    )}
                    {asks('gender') && (
                      <ChoiceGroup
                        legend="Jenis kelamin"
                        name="profile-gender"
                        options={genders}
                        value={genders.findIndex((gender) => gender === profile.gender)}
                        onChange={(index) => setProfile({ ...profile, gender: genders[index] })}
                      />
                    )}
                    {asks('city') && (
                      <label className="field">
                        <span>Kota</span>
                        <input
                          value={profile.city}
                          onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                          placeholder="Contoh: Jakarta"
                          autoComplete="off"
                          required
                        />
                      </label>
                    )}
                  </>
                )}
                {method === 'direct' ? (
                  <p className="portal-hint">
                    Cukup setujui ketentuan untuk melanjutkan tanpa mengisi data diri.
                  </p>
                ) : method === 'password' ? (
                  <p className="portal-hint">Tanyakan password WiFi kepada kasir.</p>
                ) : method === 'survey' ? (
                  <p className="portal-hint">Jawaban hanya dipakai untuk statistik gerai.</p>
                ) : method === 'profile' ? (
                  <p className="portal-hint">
                    Gunakan data contoh. Nama, email, dan nomor tidak disimpan. Yang dicatat hanya jenis
                    kelamin, kelompok usia, dan kota untuk statistik.
                  </p>
                ) : (
                  method !== 'phone' && (
                    <p className="portal-hint">
                      Gunakan data contoh. Isian hanya diperiksa di perangkat ini.
                    </p>
                  )
                )}
                <label className="check portal-check">
                  <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                  <span>
                    Saya setuju dengan{' '}
                    <button type="button" onClick={() => setLegal('terms')}>
                      syarat penggunaan
                    </button>
                    .
                  </span>
                </label>
                <label className="check portal-check">
                  <input
                    type="checkbox"
                    checked={privacy}
                    onChange={(e) => setPrivacy(e.target.checked)}
                  />
                  <span>
                    Saya menyetujui{' '}
                    <button type="button" onClick={() => setLegal('privacy')}>
                      kebijakan privasi
                    </button>
                    .
                  </span>
                </label>
                <label className="check portal-check">
                  <input
                    type="checkbox"
                    checked={marketing}
                    onChange={(e) => setMarketing(e.target.checked)}
                  />{' '}
                  Saya ingin menerima promosi (opsional).
                </label>
                {error && <ErrorState message={error} />}
                <Button size="lg" variant="green" type="submit" disabled={pending}>
                  {pending ? 'Memproses…' : 'Lanjutkan'}
                </Button>
              </form>
            </>
          )}
          {data && phase === 'sponsor' && (
            <>
              <div className={fullSponsor ? 'portal-sponsor-heading' : 'portal-heading'}>
                <h1>{campaign ? 'Konten sponsor' : 'Siap terhubung'}</h1>
                {!campaign && <p>Lanjutkan untuk menyelesaikan simulasi akses WiFi.</p>}
              </div>
              {campaign && (
                <>
                  {campaign.video && !videoFailed ? (
                    <video
                      className={fullSponsor ? 'portal-video portal-video-full' : 'portal-video'}
                      src={campaign.video}
                      poster={campaign.banner || undefined}
                      controls
                      playsInline
                      muted
                      autoPlay
                      preload="metadata"
                      onError={() => setVideoFailed(true)}
                      onPlay={() => {
                        if (!isolated && !firstVideo.current) {
                          firstVideo.current = true;
                          void send('video').catch(() => {
                            firstVideo.current = false;
                          });
                        }
                      }}
                    >
                      <track
                        kind="captions"
                        srcLang="id"
                        label="Keterangan sponsor"
                        src="/creative/captions.vtt"
                      />
                    </video>
                  ) : (
                    <Creative
                      campaign={campaign}
                      sponsor={data.sponsor}
                      format={fullSponsor ? 'full' : 'medium'}
                    />
                  )}
                  {videoFailed && (
                    <p className="portal-note">
                      Video tidak dapat diputar. Lanjutkan melalui tampilan banner.
                    </p>
                  )}
                  <div className="sponsor-timer">
                    <div>
                      <span>{remaining > 0 ? 'Lanjut dalam' : 'Tayangan sponsor'}</span>
                      <strong>{remaining > 0 ? remaining + ' detik' : 'Selesai'}</strong>
                    </div>
                    <progress aria-label="Durasi sponsor" max={seconds} value={seconds - remaining} />
                  </div>
                </>
              )}
              <Button
                variant="green"
                size="lg"
                disabled={pending || remaining > 0 || Boolean(campaign && !started)}
                onClick={() => (isolated ? navigate('connected') : update('connect', 'connected'))}
              >
                Lanjutkan
              </Button>
            </>
          )}
          {data && phase === 'connected' && (
            <>
              <div className="portal-intro">
                <motion.span
                  className="portal-signal"
                  initial={reduce ? false : { scale: 0.88 }}
                  animate={{ scale: 1 }}
                >
                  <Check size={34} />
                </motion.span>
                <h1>Simulasi WiFi terhubung</h1>
                {storeLabel}
              </div>
              {campaign && <Creative campaign={campaign} sponsor={data.sponsor} format="small" />}
              {isolated ? (
                <Button
                  size="lg"
                  variant="green"
                  onClick={() => {
                    setTerms(false);
                    setPrivacy(false);
                    setMarketing(false);
                    setPhone('');
                    setChosenMethod(undefined);
                    setPreviewStart(0);
                    navigate('welcome');
                  }}
                >
                  Ulangi pratinjau
                </Button>
              ) : (
                <div className="portal-actions">
                  {campaign && (
                    <Button size="lg" variant="green" onClick={() => setPhase('games')}>
                      <Gift size={19} /> {campaign.cta}
                    </Button>
                  )}
                  <Button
                    size="lg"
                    variant="outline"
                    disabled={pending}
                    onClick={() => update('end', 'done')}
                  >
                    Lanjut ke internet
                    <ChevronRight size={18} />
                  </Button>
                </div>
              )}
            </>
          )}
          {data && phase === 'games' && (
            <>
              <button className="back-link" onClick={() => setPhase('connected')}>
                <ArrowLeft size={16} /> Kembali
              </button>
              <div className="portal-heading">
                <h1>Main & menang</h1>
                <p>Satu kesempatan bermain untuk kampanye ini.</p>
              </div>
              {campaign && (
                <div className="game-card">
                  <span className="portal-icon">
                    <Gift size={24} />
                  </span>
                  <h2>{gameNames[campaign.game]}</h2>
                  <p>
                    {campaign.description ||
                      'Selesaikan permainan untuk kesempatan mendapatkan voucher.'}
                  </p>
                  <Button
                    size="lg"
                    variant="green"
                    disabled={pending}
                    onClick={() => update('game', 'play')}
                  >
                    Mulai permainan
                    <ArrowRight size={17} />
                  </Button>
                </div>
              )}
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() => (campaign?.social.length ? setPhase('social') : update('end', 'done'))}
              >
                Lewati permainan
              </Button>
            </>
          )}
          {data && phase === 'play' && campaign && (
            <>
              <div className="portal-heading">
                <h1>{gameHeading[campaign.game]}</h1>
                <p>
                  {gameResult
                    ? 'Hasil permainan'
                    : campaign.game === 'quiz' || campaign.game === 'guess'
                      ? Math.min(visibleIndex + 1, campaign.questions.length) +
                        ' / ' +
                        campaign.questions.length +
                        ' pertanyaan'
                      : gameHint[campaign.game]}
                </p>
              </div>
              {campaign.game === 'spin' ? (
                <>
                  <Wheel campaign={campaign} rotate={rotate} moving={moving} />
                  {!gameResult && (
                    <Button variant="green" size="lg" onClick={claim} disabled={pending || moving}>
                      {pending ? 'Memproses…' : 'Putar sekarang'}
                    </Button>
                  )}
                  {moving && <Loading label="Roda sedang berputar…" />}
                </>
              ) : (
                quizGame &&
                !gameResult && (
                  <>
                    {question && (
                      <div className="quiz-question">
                        {question.image && (
                          <img alt="Petunjuk visual produk sponsor" src={question.image} />
                        )}
                        <h2>{question.prompt}</h2>
                        {question.hint && (
                          <details>
                            <summary>Lihat petunjuk</summary>
                            {question.hint}
                          </details>
                        )}
                        {question.options.map((option, index) => (
                          <button
                            className={
                              'quiz-option ' +
                              (answerState?.answer === index
                                ? answerState.correct
                                  ? 'quiz-correct'
                                  : 'quiz-wrong'
                                : '')
                            }
                            key={option}
                            disabled={pending || Boolean(answerState)}
                            onClick={async () => {
                              if (
                                await update('answer', undefined, { index: visibleIndex, answer: index })
                              )
                                setRevealAnswer(true);
                            }}
                          >
                            <b>{String.fromCharCode(65 + index)}</b>
                            {option}
                          </button>
                        ))}
                        {answerState && (
                          <p role="status">
                            {answerState.correct ? 'Jawaban benar.' : 'Jawaban belum tepat.'}
                          </p>
                        )}
                      </div>
                    )}
                    {answerState && answers.length < campaign.questions.length && (
                      <Button variant="green" onClick={() => setRevealAnswer(false)}>
                        Pertanyaan berikutnya
                        <ArrowRight size={17} />
                      </Button>
                    )}
                    {answers.length === campaign.questions.length && (
                      <Button variant="green" onClick={claim} disabled={pending}>
                        {pending ? 'Memproses…' : 'Lihat hasil'}
                      </Button>
                    )}
                  </>
                )
              )}
              {campaign.game === 'scratch' && !gameResult && (
                <ScratchCard sponsor={sponsorName} pending={pending} onReveal={claim} />
              )}
              {campaign.game === 'memory' && board?.kind === 'memory' && (
                <MemoryGame
                  board={board}
                  images={campaign.boardSettings?.memoryImages ?? []}
                  sponsor={sponsorName}
                  disabled={pending || Boolean(gameResult)}
                  onMove={playMove}
                />
              )}
              {campaign.game === 'puzzle' && board?.kind === 'puzzle' && (
                <PuzzleGame
                  board={board}
                  image={
                    campaign.boardSettings?.puzzleImage || campaign.banner || '/creative/kopi-loka.png'
                  }
                  disabled={pending || Boolean(gameResult)}
                  onMove={playMove}
                />
              )}
              {gameResult && !moving && (
                <>
                  <div className="portal-detail" role="status">
                    <Gift size={20} />
                    <div>
                      <strong>{voucher ? 'Voucher berhasil diterbitkan' : 'Permainan selesai'}</strong>
                      <span>
                        {quizGame &&
                          'Skor ' + gameResult.score + ' / ' + campaign.questions.length + '. '}
                        {gameResult.reason
                          ? campaign.game === 'spin' && gameResult.reason === 'no-prize'
                            ? 'Hadiah belum tersedia untuk hasil ini.'
                            : gameFailures[gameResult.reason]
                          : voucher
                            ? 'Hadiah siap digunakan.'
                            : 'Hadiah belum tersedia untuk hasil ini.'}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="green"
                    onClick={() =>
                      voucher
                        ? setPhase(campaign.social.length ? 'social' : 'reward')
                        : campaign.social.length
                          ? setPhase('social')
                          : update('end', 'done')
                    }
                  >
                    {voucher ? 'Lihat voucher' : 'Lanjutkan'}
                  </Button>
                </>
              )}
              {!moving && (
                <Button
                  variant="ghost"
                  onClick={() => (campaign.social.length ? setPhase('social') : update('end', 'done'))}
                  disabled={pending}
                >
                  Lewati
                </Button>
              )}
            </>
          )}
          {data && phase === 'social' && (
            <>
              <div className="portal-heading">
                <h1>Kenali {data.sponsor?.name || 'sponsor'}</h1>
                <p>Kunjungi kanal sponsor jika kamu tertarik. Kamu bisa melewati langkah ini.</p>
              </div>
              {campaign?.social.map((link, index) => (
                <Button
                  key={link.label + index}
                  variant="outline"
                  onClick={() => socialClick(index, link.url)}
                  disabled={pending}
                >
                  {link.label}
                  <ExternalLink size={16} />
                </Button>
              ))}
              <Button
                variant="green"
                onClick={() => (voucher ? setPhase('reward') : update('end', 'done'))}
                disabled={pending}
              >
                {voucher ? 'Lanjut ke voucher' : 'Lewati dan lanjutkan'}
                <ArrowRight size={17} />
              </Button>
            </>
          )}
          {data && phase === 'reward' && voucher && (
            <>
              <div className="portal-heading">
                <span className="portal-icon">
                  <Ticket size={26} />
                </span>
                <h1>Voucher kamu siap!</h1>
                <p>Tunjukkan kode ini ke kasir gerai demo yang berpartisipasi.</p>
              </div>
              <article className="ticket">
                <div className="ticket-top">
                  <span>{data.sponsor?.name || 'FamilyMart demo'}</span>
                  <strong>{amount(voucher)}</strong>
                  <span>{voucher.title}</span>
                </div>
                <div className="ticket-body">
                  <Qr value={voucher.code} size={120} label="QR penukaran voucher" />
                  <Barcode code={voucher.code} />
                  <strong>{voucher.code}</strong>
                  <span>
                    {voucher.status === 'Redeemed'
                      ? 'Sudah ditukar'
                      : voucher.status === 'Expired'
                        ? 'Kedaluwarsa'
                        : voucher.status === 'Cancelled'
                          ? 'Dibatalkan'
                          : 'Berlaku sampai ' + localDate(voucher.expires)}
                  </span>
                  <p>{voucher.terms}</p>
                </div>
              </article>
              <div className="portal-actions">
                <Button variant="green" size="lg" onClick={saveVoucher}>
                  <Copy size={17} />
                  {copied ? 'Unduh kembali kode' : 'Simpan kode voucher'}
                </Button>
                <Button variant="ghost" disabled={pending} onClick={() => update('end', 'done')}>
                  Lanjut menjelajah
                  <ArrowRight size={17} />
                </Button>
              </div>
            </>
          )}
          {data && phase === 'done' && (
            <>
              <div className="portal-intro">
                <span className="portal-signal">
                  <Globe size={31} />
                </span>
                <h1>Selamat menjelajah</h1>
                {storeLabel}
                <p>Simulasi akses WiFi selesai.</p>
              </div>
              <Button variant="green" size="lg" asChild>
                <a href="https://www.google.com/" rel="noreferrer">
                  Buka internet
                  <ExternalLink size={17} />
                </a>
              </Button>
              {voucher && (
                <Button variant="outline" onClick={() => setPhase('reward')}>
                  Lihat voucher
                </Button>
              )}
            </>
          )}
        </section>
      </div>
      {legal && (
        <div className="legal-scrim" onClick={() => setLegal(null)}>
          <section
            className="legal-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={legal === 'terms' ? 'Syarat penggunaan' : 'Kebijakan privasi'}
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              aria-label="Tutup"
              variant="ghost"
              size="icon"
              autoFocus
              onClick={() => setLegal(null)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setLegal(null);
              }}
            >
              <X size={20} />
            </Button>
            <h2>{legal === 'terms' ? 'Syarat penggunaan' : 'Kebijakan privasi'}</h2>
            <p>{data?.settings[legal]}</p>
          </section>
        </div>
      )}
    </main>
  );
}
