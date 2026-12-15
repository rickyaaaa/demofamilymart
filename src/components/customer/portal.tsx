'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Coffee,
  Copy,
  ExternalLink,
  Gift,
  Globe,
  MapPin,
  ShieldCheck,
  Ticket,
  Wifi,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import JsBarcode from 'jsbarcode';
import { Brand, ErrorState, Loading, Qr } from '@/components/ui/shared';
import { Button } from '@/components/ui/button';
import { errorText, request } from '@/lib/client';
import { gameNames, rupiah, type Game } from '@/lib/model';
import { type BoardMove } from '@/lib/game-boards';
import { MemoryGame, PuzzleGame, ScratchCard } from './mini-games';
import type { PortalData } from '@/lib/journey';

type Phase =
  'welcome' | 'consent' | 'sponsor' | 'connected' | 'games' | 'play' | 'social' | 'reward' | 'done';
type StageData = NonNullable<PortalData['campaign']>;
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
function Creative({ campaign, sponsor }: { campaign: StageData; sponsor: PortalData['sponsor'] }) {
  return (
    <div
      className={'portal-creative ' + (campaign.banner ? 'with-image' : '')}
      style={{
        backgroundColor: sponsor?.color || '#00783f',
        ...(campaign.banner
          ? { backgroundImage: 'url("' + campaign.banner.replaceAll('"', '%22') + '")' }
          : {}),
      }}
    >
      <div>
        {sponsor?.logo ? (
          <img alt={sponsor.name} className="sponsor-logo" src={sponsor.logo} />
        ) : (
          <strong>{sponsor?.name || 'Sponsor demo'}</strong>
        )}
        <span>{campaign.name}</span>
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
export function Portal({ store, via, preview }: { store: string; via: string; preview?: string }) {
  const [data, setData] = useState<PortalData | null>(null);
  const [phase, setPhase] = useState<Phase>('welcome');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState(0);
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [phone, setPhone] = useState('');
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
    async (step: string, values: Record<string, unknown> = {}) =>
      request<PortalData>('/api/journey', { store, step, ...values }),
    [store],
  );
  useEffect(() => {
    let current = true;
    async function boot() {
      try {
        const path =
          '/api/portal?store=' +
          encodeURIComponent(store) +
          (preview ? '&preview=' + encodeURIComponent(preview) : '');
        let value = await request<PortalData>(path);
        if (!preview && !value.session) value = await send('open', { via });
        if (!current) return;
        setData(value);
        setPhase(phaseFrom(value));
      } catch (e) {
        if (current) setError(errorText(e));
      }
    }
    void boot();
    return () => {
      current = false;
    };
  }, [store, preview, via, send, retry]);
  const pendingVoucherCode = data?.voucher?.status === 'Claimed' ? data.voucher.code : null;
  useEffect(() => {
    if (phase !== 'reward' || !pendingVoucherCode || preview) return;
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
  }, [phase, pendingVoucherCode, preview, store]);
  useEffect(() => {
    if (phase !== 'sponsor' || !data?.session?.impression) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 125);
    return () => clearInterval(timer);
  }, [phase, data?.session?.impression]);
  useEffect(() => {
    if (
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
  }, [phase, data, send]);
  const campaign = data?.campaign;
  const seconds = campaign?.seconds ?? 0;
  const expires = (data?.session?.impression ? Date.parse(data.session.impression) : 0) + seconds * 1000;
  const remaining = campaign
    ? now && data?.session?.impression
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
  async function submitConsent(event: FormEvent) {
    event.preventDefault();
    const normalized = phone.replace(/[\s-]/g, '').replace(/^(\+62|62|0)/, '');
    if (!/^8\d{8,11}$/.test(normalized)) {
      setError('Masukkan 9–12 digit yang dimulai dengan 8.');
      return;
    }
    if (!terms || !privacy) {
      setError('Setujui syarat penggunaan dan kebijakan privasi.');
      return;
    }
    const result = await update('consent', 'sponsor', { phone: normalized, terms, privacy, marketing });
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
  const caption =
    phase === 'welcome'
      ? 'Akses WiFi'
      : phase === 'consent'
        ? 'Nomor & izin'
        : phase === 'sponsor'
          ? 'Konten sponsor'
          : '';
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
  return (
    <main className={'portal-page ' + (preview ? 'preview-portal' : '')} lang="id">
      <div className="portal-shell">
        <div className="brand-stripes" />
        <header className="portal-header">
          <Brand compact link={!preview} />
          <span>Demo tidak resmi</span>
        </header>
        {data && (
          <div className="portal-store">
            <MapPin size={14} />
            <strong>{data.store.name}</strong>
            <span>{data.store.code}</span>
          </div>
        )}
        {caption && !preview && (
          <div className="portal-progress">
            <div
              style={{ width: phase === 'welcome' ? '33.33%' : phase === 'consent' ? '66.66%' : '100%' }}
            />
            <span>
              {phase === 'welcome' ? '1' : phase === 'consent' ? '2' : '3'} / 3 · {caption}
            </span>
          </div>
        )}
        <section className="portal-body">
          {error && <ErrorState message={error} />}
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
              <div className="portal-welcome">
                <span className="portal-icon">
                  <Wifi size={32} />
                </span>
                <h1>{data.settings.welcome}</h1>
                <p>
                  Terhubung saat mampir di FamilyMart. Nikmati WiFi dan temukan promo di gerai demo ini.
                </p>
              </div>
              {campaign && (
                <div>
                  <span className="asset-label">SPONSOR ILUSTRATIF</span>
                  <Creative campaign={campaign} sponsor={data.sponsor} />
                </div>
              )}
              <div className="portal-actions">
                <Button
                  size="lg"
                  variant="green"
                  disabled={Boolean(preview)}
                  onClick={() => setPhase('consent')}
                >
                  {data.settings.cta}
                  <ArrowRight size={18} />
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
              <button className="back-link" onClick={() => setPhase('welcome')}>
                <ArrowLeft size={16} /> Kembali
              </button>
              <div className="portal-heading">
                <h1>Nomor & persetujuan</h1>
                <p>Isi nomor contoh untuk mencoba simulasi. Kami tidak mengirim SMS.</p>
              </div>
              <form className="stack" onSubmit={submitConsent}>
                <label className="field">
                  <span>Nomor ponsel</span>
                  <span className="phone-field">
                    <strong>+62</strong>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      inputMode="tel"
                      autoComplete="off"
                      placeholder="812 0000 0001"
                      required
                    />
                  </span>
                </label>
                <button
                  className="sample-number"
                  type="button"
                  onClick={() =>
                    setPhone('812000' + String(Math.floor(Math.random() * 100000)).padStart(5, '0'))
                  }
                >
                  Isi nomor contoh
                </button>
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
                <Button size="lg" variant="green" type="submit" disabled={pending}>
                  {pending ? 'Memproses…' : 'Lanjutkan'}
                  <ArrowRight size={18} />
                </Button>
              </form>
            </>
          )}
          {data && phase === 'sponsor' && (
            <>
              <div className="portal-heading">
                <h1>{campaign ? 'Konten sponsor' : 'Siap terhubung'}</h1>
                <p>
                  {campaign
                    ? 'Lihat konten ini sebelum melanjutkan.'
                    : 'Lanjutkan untuk menyelesaikan simulasi akses WiFi.'}
                </p>
              </div>
              {campaign && (
                <>
                  {campaign.video && !videoFailed ? (
                    <video
                      className="portal-video"
                      src={campaign.video}
                      poster={campaign.banner || undefined}
                      controls
                      playsInline
                      muted
                      autoPlay
                      preload="metadata"
                      onError={() => setVideoFailed(true)}
                      onPlay={() => {
                        if (!firstVideo.current) {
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
                    <Creative campaign={campaign} sponsor={data.sponsor} />
                  )}
                  {videoFailed && (
                    <p className="portal-note">
                      Video tidak dapat diputar. Lanjutkan melalui tampilan banner.
                    </p>
                  )}
                  <div className="sponsor-timer">
                    <div>
                      <span>{data.sponsor?.name || 'Sponsor demo'}</span>
                      <strong>{remaining > 0 ? remaining + ' detik' : 'Selesai'}</strong>
                    </div>
                    <progress max={seconds} value={seconds - remaining} />
                  </div>
                </>
              )}
              <Button
                variant="green"
                size="lg"
                disabled={pending || remaining > 0 || Boolean(campaign && !data.session?.impression)}
                onClick={() => update('connect', 'connected')}
              >
                Lanjutkan
                <ArrowRight size={18} />
              </Button>
            </>
          )}
          {data && phase === 'connected' && (
            <>
              <div className="portal-welcome">
                <motion.span
                  className="portal-icon"
                  initial={reduce ? false : { scale: 0.88 }}
                  animate={{ scale: 1 }}
                >
                  <Check size={34} />
                </motion.span>
                <h1>Simulasi WiFi terhubung</h1>
                <p>Akses demo siap. Kamu bisa lanjut menjelajah atau mencoba permainan sponsor.</p>
              </div>
              <div className="portal-detail">
                <Wifi size={21} />
                <div>
                  <strong>FamilyMart Free WiFi</strong>
                  <span>{data.store.name} · Sesi demo</span>
                </div>
                <span className="connected-dot" />
              </div>
              <div className="portal-actions">
                {campaign && (
                  <Button size="lg" variant="green" onClick={() => setPhase('games')}>
                    <Gift size={19} /> {campaign.cta}
                    <ArrowRight size={18} />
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
            </>
          )}
          {data && phase === 'games' && (
            <>
              <button className="back-link" onClick={() => setPhase('connected')}>
                <ArrowLeft size={16} /> Kembali
              </button>
              <div className="portal-heading">
                <h1>Main & menang</h1>
                <p>Satu kesempatan per nomor demo untuk kampanye ini.</p>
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
              <div className="portal-welcome">
                <span className="portal-icon">
                  <Globe size={31} />
                </span>
                <h1>Selamat menjelajah</h1>
                <p>Simulasi portal selesai. Kamu bisa membuka halaman internet di bawah.</p>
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
        <footer className="portal-footer">
          <ShieldCheck size={15} /> Simulasi portal · Gerai dan sponsor ilustratif
        </footer>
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
