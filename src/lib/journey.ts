import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { digest } from './auth';
import { Problem } from './database';
import { demoGateway, demoPhone } from './integrations';
import {
  boardDefaults,
  boardOutcome,
  isBoardGame,
  moveBoard,
  publicBoard,
  startBoard,
  type BoardMove,
} from './game-boards';
import {
  accessMethods,
  ageBand,
  campaignFor,
  dateKey,
  defaultAccess,
  genders,
  publicAccess,
  publicCampaign,
  voucherStatus,
  type Campaign,
  type EventType,
  type PortalAccess,
  type Session,
  type State,
  type Voucher,
} from './model';

const actions = z.discriminatedUnion('step', [
  z.object({
    step: z.literal('open'),
    via: z.enum(['QR code', 'Login page', 'Voucher', 'Other']).default('Login page'),
  }),
  z.object({
    step: z.literal('consent'),
    method: z.enum(accessMethods).default('phone'),
    phone: z
      .string()
      .trim()
      .regex(/^8[0-9]{8,11}$/, 'Masukkan 9–12 digit yang dimulai dengan 8.')
      .optional(),
    password: z.string().max(64).optional(),
    survey: z.array(z.number().int().nonnegative()).max(3).optional(),
    profile: z
      .object({
        name: z.string().trim().max(80),
        email: z.string().trim().max(120),
        birthdate: z.string().trim().max(10),
        gender: z.string().trim().max(40),
        city: z.string().trim().max(60),
      })
      .partial()
      .optional(),
    otp: z.string().trim().max(6).optional(),
    terms: z.literal(true),
    privacy: z.literal(true),
    marketing: z.boolean(),
  }),
  z.object({
    step: z.literal('otp'),
    phone: z
      .string()
      .trim()
      .regex(/^8[0-9]{8,11}$/, 'Masukkan 9–12 digit yang dimulai dengan 8.'),
  }),
  z.object({ step: z.literal('impression') }),
  z.object({ step: z.literal('video') }),
  z.object({ step: z.literal('connect') }),
  z.object({ step: z.literal('game') }),
  z.object({
    step: z.literal('answer'),
    index: z.number().int().nonnegative(),
    answer: z.number().int().nonnegative(),
  }),
  z.object({ step: z.literal('claim') }),
  z.object({
    step: z.literal('memory_flip'),
    index: z.number().int().min(0).max(15),
    revision: z.number().int().nonnegative(),
  }),
  z.object({ step: z.literal('memory_clear'), revision: z.number().int().nonnegative() }),
  z.object({
    step: z.literal('puzzle_move'),
    index: z.number().int().min(0).max(8),
    revision: z.number().int().nonnegative(),
  }),
  z.object({ step: z.literal('social'), index: z.number().int().nonnegative() }),
  z.object({ step: z.literal('end') }),
]);
type Action = z.infer<typeof actions>;
const isBoardMove = (action: Action): action is BoardMove =>
  action.step === 'memory_flip' || action.step === 'memory_clear' || action.step === 'puzzle_move';
export const journeySchema = z.intersection(z.object({ store: z.string().max(35) }), actions);
type JourneySession = Session & { config?: Campaign; answers?: number[] };
const now = () => new Date().toISOString();

function event(
  draft: State,
  s: Session,
  type: EventType,
  meta?: Record<string, string | number>,
  suffix = '',
) {
  const id = [s.id, type, suffix].filter(Boolean).join(':');
  if (!draft.events.some((item) => item.id === id))
    draft.events.push({
      id,
      session: s.id,
      store: s.store,
      campaign: s.campaign,
      sponsor: s.sponsor,
      type,
      at: now(),
      meta,
      demo: true,
    });
}
function selection(draft: State, code: string) {
  const store = draft.stores.find((store) => store.code === code);
  if (!store) throw new Problem('Kode gerai tidak ditemukan.', 404);
  if (store.status !== 'Active') throw new Problem('Portal gerai sedang tidak tersedia.', 409);
  return { store, campaign: campaignFor(draft.campaigns, store.id) };
}
function findSession(draft: State, key: string, storeId: string): JourneySession | undefined {
  return draft.sessions.find((session) => session.key === key && session.store === storeId);
}
export function portalView(draft: State, key: string, code: string, preview = '') {
  const { store, campaign } = selection(draft, code);
  const session = preview ? undefined : findSession(draft, key, store.id);
  const pinned =
    preview && preview !== 'auto'
      ? draft.campaigns.find((c) => c.id === preview && !c.removed)
      : session?.consent
        ? session.config
        : campaign;
  const voucher = draft.vouchers.find((v) => v.id === session?.result?.voucher);
  const sponsor = draft.sponsors.find((s) => s.id === pinned?.sponsor);
  return {
    store: { code: store.code, name: store.name, city: store.city },
    campaign: pinned ? publicCampaign(pinned) : null,
    sponsor: sponsor ? { name: sponsor.name, color: sponsor.color, logo: sponsor.logo } : null,
    settings: { ...draft.settings, access: publicAccess(draft.settings.access ?? defaultAccess) },
    session: session
      ? {
          consent: session.consent,
          impression: session.impression,
          connected: session.connected,
          gameStarted: session.gameStarted,
          ended: session.ended,
          result: session.result,
          // SMS is simulated in this demo, so the requesting device is shown the code it would receive.
          otp:
            session.otp && !session.consent
              ? { sentTo: session.otp.hint, demoCode: session.otp.code, expires: session.otp.expires }
              : null,
          board: session.board ? publicBoard(session.board) : null,
          answers: (session.answers ?? []).map((answer, index) => ({
            answer,
            correct: answer === pinned?.questions[index]?.correct,
          })),
        }
      : null,
    voucher: voucher ? { ...voucher, session: undefined, status: voucherStatus(voucher) } : null,
  };
}
export type PortalData = ReturnType<typeof portalView>;

function eligibleCampaign(draft: State, session: JourneySession) {
  const current = draft.campaigns.find((c) => c.id === session.campaign && !c.removed);
  const day = dateKey(Date.now());
  if (
    !session.config ||
    !current ||
    current.status !== 'Active' ||
    current.start > day ||
    current.end < day ||
    (current.stores.length && !current.stores.includes(session.store))
  )
    throw new Problem('Kampanye ini sudah tidak tersedia.', 409);
  return { current, config: session.config };
}

function completeGame(
  draft: State,
  session: JourneySession,
  config: Campaign,
  inventory: number,
  outcome: { score: number; segment?: number; moves?: number; failure?: 'moves' | 'no-prize' | 'score' },
) {
  const { score, segment, moves } = outcome;
  const value = segment === undefined ? config.amount : config.prizes[segment].value;
  const claimed = draft.vouchers.filter(
    (v) => v.campaign === config.id && v.status !== 'Cancelled',
  ).length;
  const reason =
    outcome.failure ??
    (value === 0 && config.rewardType !== 'Free item'
      ? 'no-prize'
      : claimed >= inventory
        ? 'stock'
        : undefined);
  session.result = { score, segment, reason };
  event(draft, session, 'game_completed', {
    score,
    game: config.game,
    outcome: reason ?? 'reward',
    ...(moves === undefined ? {} : { moves }),
  });
  if (reason) return;

  let voucherCode: string;
  do {
    voucherCode = 'FM-' + randomBytes(5).toString('hex').toUpperCase();
  } while (draft.vouchers.some((v) => v.code === voucherCode));
  const voucher: Voucher = {
    id: randomUUID(),
    code: voucherCode,
    session: session.id,
    campaign: config.id,
    sponsor: config.sponsor,
    title: config.rewardName,
    rewardType: config.rewardType,
    value,
    stores: config.stores,
    terms: config.terms,
    issued: now(),
    expires: new Date(Date.now() + config.validity * 86400000).toISOString(),
    status: 'Claimed',
  };
  draft.vouchers.push(voucher);
  session.result.voucher = voucher.id;
  event(draft, session, 'voucher_claimed', { value });
}

const otpLifetime = 5 * 60000;
type Consent = Extract<Action, { step: 'consent' }>;
// Checks the fields each sign-in method requires and returns what may be kept: survey answers,
// coarse profile segments, and an identity used only for hashing the visitor id.
function checkAccess(access: PortalAccess, session: Session, action: Consent) {
  const result: { survey?: Session['survey']; profile?: Session['profile']; identity?: string } = {};
  if (action.method === 'password') {
    const expected = access.password ?? '';
    const given = action.password ?? '';
    const a = createHash('sha256').update(given).digest();
    const b = createHash('sha256').update(expected).digest();
    if (!expected || !timingSafeEqual(a, b)) throw new Problem('Password WiFi salah.');
  }
  if (action.method === 'survey') {
    const questions = access.survey ?? [];
    const answers = action.survey ?? [];
    if (
      !questions.length ||
      answers.length !== questions.length ||
      answers.some((answer, index) => answer >= questions[index].options.length)
    )
      throw new Problem('Jawab semua pertanyaan survei.');
    result.survey = answers.map((answer, index) => ({
      question: questions[index].prompt,
      answer: questions[index].options[answer],
    }));
  }
  if (action.method === 'profile') {
    const fields = access.profile?.fields ?? [];
    const profile = action.profile ?? {};
    const need = (field: string) => fields.includes(field as never);
    if (need('name') && !profile.name) throw new Problem('Isi nama Anda.');
    if (need('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email ?? ''))
      throw new Problem('Alamat email tidak valid.');
    if (need('phone') && (!action.phone || !demoPhone.verifyExample(action.phone).accepted))
      throw new Problem('Nomor contoh tidak valid.');
    if (need('birthdate')) {
      const time = Date.parse((profile.birthdate ?? '') + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(profile.birthdate ?? '') || !time || time > Date.now())
        throw new Problem('Tanggal lahir tidak valid.');
    }
    if (need('gender') && !genders.includes(profile.gender as (typeof genders)[number]))
      throw new Problem('Pilih jenis kelamin.');
    if (need('city') && !profile.city) throw new Problem('Isi kota Anda.');
    if (access.profile?.otp && need('phone')) {
      const otp = session.otp;
      if (!otp || otp.phone !== digest('otp:' + action.phone))
        throw new Problem('Minta kode verifikasi terlebih dahulu.', 409);
      if (Date.parse(otp.expires) < Date.now())
        throw new Problem('Kode verifikasi kedaluwarsa. Minta kode baru.');
      if (otp.attempts >= 5) throw new Problem('Terlalu banyak percobaan. Minta kode baru.', 429);
      if (action.otp !== otp.code) {
        otp.attempts += 1;
        throw new Problem('Kode verifikasi salah.');
      }
    }
    result.profile = {
      gender: need('gender') ? profile.gender : undefined,
      age: need('birthdate') && profile.birthdate ? ageBand(profile.birthdate) : undefined,
      city: need('city') ? profile.city : undefined,
    };
    result.identity = need('phone')
      ? action.phone
      : need('email')
        ? profile.email?.toLowerCase()
        : undefined;
  }
  return result;
}

export function advance(draft: State, key: string, code: string, action: Action) {
  const { store, campaign } = selection(draft, code);
  let session = findSession(draft, key, store.id);
  if (action.step === 'open') {
    if (!session) {
      session = {
        id: randomUUID(),
        key,
        store: store.id,
        campaign: campaign?.id ?? '',
        sponsor: campaign?.sponsor ?? '',
        config: campaign ? structuredClone(campaign) : undefined,
        opened: now(),
        via: action.via,
        demo: true,
      };
      draft.sessions.push(session);
      event(draft, session, 'portal_opened', { via: session.via });
    }
    return portalView(draft, key, code);
  }
  if (!session) throw new Problem('Buka kembali portal untuk memulai sesi.', 409);
  if (action.step === 'otp') {
    const access = draft.settings.access ?? defaultAccess;
    if (session.consent) return portalView(draft, key, code);
    if (!access.methods.includes('profile') || !access.profile?.otp)
      throw new Problem('Verifikasi SMS tidak aktif untuk portal ini.', 409);
    if (!demoPhone.verifyExample(action.phone).accepted) throw new Problem('Nomor contoh tidak valid.');
    if (session.otp && Date.parse(session.otp.expires) - Date.now() > otpLifetime - 30000)
      throw new Problem('Tunggu 30 detik sebelum meminta kode baru.', 429);
    session.otp = {
      code: String(randomInt(100000, 1000000)),
      phone: digest('otp:' + action.phone),
      hint: '+62 ••• ' + action.phone.slice(-4),
      expires: new Date(Date.now() + otpLifetime).toISOString(),
      attempts: 0,
    };
    return portalView(draft, key, code);
  }
  if (action.step === 'consent') {
    if (!session.consent) {
      const access = draft.settings.access ?? defaultAccess;
      if (!access.methods.includes(action.method))
        throw new Problem('Metode masuk sudah berubah. Muat ulang portal untuk melanjutkan.', 409);
      if (
        action.method === 'phone' &&
        (!action.phone || !demoPhone.verifyExample(action.phone).accepted)
      )
        throw new Problem('Nomor contoh tidak valid.');
      const details = checkAccess(access, session, action);
      session.campaign = campaign?.id ?? '';
      session.sponsor = campaign?.sponsor ?? '';
      session.config = campaign ? structuredClone(campaign) : undefined;
      session.consent = now();
      session.marketing = action.marketing;
      session.method = action.method;
      session.survey = details.survey;
      session.profile = details.profile;
      delete session.otp;
      session.visitor = details.identity
        ? digest('visitor:' + details.identity)
        : action.method === 'phone'
          ? digest('visitor:' + action.phone)
          : digest('demo:' + key);
      event(draft, session, 'consent_submitted', { method: action.method });
    }
    return portalView(draft, key, code);
  }
  if (!session.consent) throw new Problem('Lengkapi persetujuan terlebih dahulu.', 409);
  const config = session.config;
  if (action.step === 'impression' && config && !session.impression) {
    session.impression = now();
    event(draft, session, 'campaign_impression');
  }
  if (action.step === 'video' && config?.video && session.impression)
    event(draft, session, 'video_started');
  if (action.step === 'connect' && !session.connected) {
    if (
      config &&
      (!session.impression || Date.now() - Date.parse(session.impression) < config.seconds * 1000)
    )
      throw new Problem('Tunggu hingga konten sponsor selesai.', 409);
    if (config) {
      session.completed = now();
      event(draft, session, 'video_completed');
    }
    const authorization = demoGateway.authorize({ sessionId: session.id, storeId: session.store });
    session.connected = now();
    event(draft, session, 'wifi_connection_simulated', { adapter: authorization.type });
  }
  const playing =
    action.step === 'game' || action.step === 'answer' || action.step === 'claim' || isBoardMove(action);
  if ((playing || action.step === 'social' || action.step === 'end') && !session.connected)
    throw new Problem('Selesaikan simulasi koneksi dahulu.', 409);
  if (playing) {
    if (session.result) return portalView(draft, key, code);
    if (session.ended) throw new Problem('Sesi permainan sudah ditutup.', 409);
    const { current, config } = eligibleCampaign(draft, session);
    const previous = draft.sessions.filter(
      (s) => s.campaign === session.campaign && s.id !== session.id,
    );
    if (previous.some((s) => s.visitor === session.visitor && s.gameStarted))
      throw new Problem('Kesempatan bermain sudah digunakan.', 409);
    if (previous.filter((s) => s.gameStarted).length >= current.maxParticipants && !session.gameStarted)
      throw new Problem('Batas partisipasi kampanye tercapai.', 409);
    if (action.step === 'game' && !session.gameStarted) {
      session.gameStarted = now();
      session.answers = [];
      if (isBoardGame(config.game))
        session.board = startBoard(config.game, config.boardSettings ?? boardDefaults, randomInt);
      event(draft, session, 'game_started', { game: config.game });
    }
    if (action.step !== 'game' && !session.gameStarted)
      throw new Problem('Mulai permainan terlebih dahulu.', 409);
    const answers = session.answers ?? [];
    if (action.step === 'answer') {
      const question = config.questions[action.index];
      if (
        !['quiz', 'guess'].includes(config.game) ||
        !question ||
        action.answer >= question.options.length
      )
        throw new Problem('Jawaban tidak valid.');
      if (action.index === answers.length) session.answers = [...answers, action.answer];
      else if (action.index > answers.length || answers[action.index] !== action.answer)
        throw new Problem('Jawaban ini sudah dikunci.', 409);
    }
    if (isBoardMove(action)) {
      const board = session.board;
      if (!board) throw new Problem('Papan permainan tidak tersedia.', 409);
      if (action.revision < board.revision) return portalView(draft, key, code);
      if (action.revision !== board.revision) throw new Problem('Muat ulang papan permainan.', 409);
      const next = moveBoard(board, action);
      if (!next) throw new Problem('Langkah ini tidak tersedia.', 409);
      session.board = next;
      const result = boardOutcome(next);
      if (result) {
        completeGame(draft, session, config, current.quantity, {
          score: next.kind === 'memory' ? next.matched.length / 2 : Number(result === 'won'),
          moves: next.moves,
          failure: result === 'lost' ? 'moves' : undefined,
        });
      }
    }
    if (action.step === 'claim') {
      if (isBoardGame(config.game))
        throw new Problem('Selesaikan papan permainan terlebih dahulu.', 409);
      if (config.game === 'spin' || config.game === 'scratch') {
        const weight = config.prizes.reduce((sum, prize) => sum + prize.weight, 0);
        let ticket = weight > 0 ? randomInt(weight) : -1;
        const segment =
          weight > 0 ? config.prizes.findIndex((prize) => (ticket -= prize.weight) < 0) : -1;
        completeGame(draft, session, config, current.quantity, {
          score: 0,
          segment: segment < 0 ? undefined : segment,
          failure: segment < 0 ? 'no-prize' : undefined,
        });
      } else {
        if (answers.length !== config.questions.length)
          throw new Problem('Jawab semua pertanyaan terlebih dahulu.', 409);
        const score = answers.reduce(
          (total, answer, index) => total + Number(answer === config.questions[index].correct),
          0,
        );
        completeGame(draft, session, config, current.quantity, {
          score,
          failure: score < config.minScore ? 'score' : undefined,
        });
      }
    }
  }
  if (action.step === 'social') {
    const link = config?.social[action.index];
    if (!link) throw new Problem('Tautan tidak tersedia.', 404);
    event(draft, session, 'social_link_clicked', { label: link.label }, String(action.index));
  }
  if (action.step === 'end' && !session.ended) {
    session.ended = now();
    event(draft, session, 'session_ended');
  }
  return portalView(draft, key, code);
}
export function cashier(draft: State, code: string, storeId: string, commit: boolean, actor: string) {
  const voucher = draft.vouchers.find((v) => v.code === code.trim().toUpperCase());
  const store = draft.stores.find((s) => s.id === storeId && s.status === 'Active');
  if (!store) throw new Problem('Select an active store.');
  if (!voucher) throw new Problem('Voucher code was not found.', 404);
  if (voucher.stores.length && !voucher.stores.includes(storeId))
    throw new Problem('This voucher is not valid at the selected store.', 409);
  if (!commit) return { ...voucher, session: undefined, status: voucherStatus(voucher) };
  const status = voucherStatus(voucher);
  if (status !== 'Claimed')
    throw new Problem('Voucher cannot be redeemed. Status: ' + status + '.', 409);
  voucher.status = 'Redeemed';
  voucher.redeemed = now();
  voucher.redeemedStore = store.id;
  const session = draft.sessions.find((s) => s.id === voucher.session);
  if (session)
    event(draft, { ...session, store: store.id }, 'voucher_redeemed', { value: voucher.value });
  draft.audit.push({
    id: randomUUID(),
    at: now(),
    actor,
    action: 'voucher_redeemed',
    subject: voucher.code,
  });
  return { ...voucher, session: undefined };
}
