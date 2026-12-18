import type { BoardSettings, GameBoard } from './game-boards';

export const statuses = ['Draft', 'Scheduled', 'Active', 'Paused', 'Completed'] as const;
export const gameNames = {
  spin: 'Spin the Wheel',
  quiz: 'Quiz Challenge',
  guess: 'Guess the Product',
  scratch: 'Scratch Card',
  memory: 'Memory Game',
  puzzle: 'Puzzle Game',
} as const;
export type Game = keyof typeof gameNames;
export type Role = 'Admin' | 'Presenter' | 'Viewer';
export function shareableOrigin(origin: string) {
  const host = new URL(origin).hostname;
  return (
    host !== 'localhost' &&
    !host.endsWith('.localhost') &&
    host !== '0.0.0.0' &&
    host !== '[::1]' &&
    host !== '[::]' &&
    !host.startsWith('127.')
  );
}
export type Profile = { id: string; name: string; email: string; role: Role };
export type Store = {
  id: string;
  code: string;
  name: string;
  address: string;
  city: string;
  region: string;
  status: 'Active' | 'Offline';
  gateway: string;
};
export type Sponsor = {
  id: string;
  name: string;
  category: string;
  color: string;
  logo: string;
  description: string;
  contact: string;
  email: string;
  website: string;
  social: string;
  plan: 'Basic' | 'Engage' | 'Premium';
};
export type Question = {
  prompt: string;
  options: string[];
  correct: number;
  hint: string;
  image: string;
};
export type Prize = { label: string; value: number; weight: number };
export const bannerFormats = ['small', 'medium', 'full'] as const;
export type BannerFormat = (typeof bannerFormats)[number];
export const accessMethods = [
  'phone',
  'email',
  'account',
  'password',
  'survey',
  'profile',
  'direct',
] as const;
export type AccessMethod = (typeof accessMethods)[number];
export const profileFields = ['name', 'phone', 'email', 'birthdate', 'gender', 'city'] as const;
export type ProfileField = (typeof profileFields)[number];
export const genders = ['Perempuan', 'Laki-laki', 'Tidak ingin menyebutkan'] as const;
export type SurveyQuestion = { prompt: string; options: string[] };
export type ProfileSettings = { fields: ProfileField[]; otp: boolean };
export type PortalAccess = {
  methods: AccessMethod[];
  defaultMethod: AccessMethod;
  // Shared venue password. Only the server reads it; the public portal view strips it.
  password?: string;
  survey?: SurveyQuestion[];
  profile?: ProfileSettings;
};
export const defaultSurvey: SurveyQuestion[] = [
  {
    prompt: 'Seberapa sering Anda belanja di FamilyMart?',
    options: ['Hampir setiap hari', 'Beberapa kali seminggu', 'Sesekali'],
  },
  {
    prompt: 'Apa yang paling sering Anda beli?',
    options: ['Minuman', 'Makanan siap saji', 'Camilan', 'Kebutuhan harian'],
  },
];
export const defaultProfile: ProfileSettings = { fields: ['name', 'phone', 'gender'], otp: true };
export const defaultAccess: PortalAccess = {
  methods: ['phone', 'email', 'account'],
  defaultMethod: 'phone',
};
export function publicAccess(access: PortalAccess = defaultAccess) {
  const { password, ...rest } = access;
  return { ...rest, password: undefined, hasPassword: Boolean(password) };
}
export function ageBand(birthdate: string, now = Date.now()) {
  const born = new Date(birthdate + 'T00:00:00Z');
  const today = new Date(now);
  let age = today.getUTCFullYear() - born.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < born.getUTCMonth() ||
    (today.getUTCMonth() === born.getUTCMonth() && today.getUTCDate() < born.getUTCDate());
  if (beforeBirthday) age -= 1;
  if (age < 18) return 'Under 18';
  if (age < 25) return '18-24';
  if (age < 35) return '25-34';
  if (age < 45) return '35-44';
  return '45+';
}
export type Campaign = {
  id: string;
  name: string;
  sponsor: string;
  description: string;
  type: string;
  start: string;
  end: string;
  stores: string[];
  status: (typeof statuses)[number];
  priority: number;
  banner: string;
  bannerFormat?: BannerFormat;
  video: string;
  seconds: number;
  game: Game;
  questions: Question[];
  prizes: Prize[];
  minScore: number;
  boardSettings?: BoardSettings;
  rewardName: string;
  amount: number;
  rewardType: string;
  quantity: number;
  validity: number;
  terms: string;
  social: { label: string; url: string }[];
  cta: string;
  target: number;
  maxParticipants: number;
  removed?: boolean;
};
export type Voucher = {
  id: string;
  code: string;
  session: string;
  campaign: string;
  sponsor: string;
  title: string;
  rewardType: string;
  value: number;
  stores: string[];
  terms: string;
  issued: string;
  expires: string;
  status: 'Available' | 'Claimed' | 'Redeemed' | 'Cancelled';
  redeemed?: string;
  redeemedStore?: string;
};
export type Session = {
  id: string;
  key: string;
  store: string;
  campaign: string;
  sponsor: string;
  opened: string;
  consent?: string;
  method?: AccessMethod;
  marketing?: boolean;
  survey?: { question: string; answer: string }[];
  // Only coarse segments are kept; names, emails and numbers are never stored.
  profile?: { gender?: string; age?: string; city?: string };
  otp?: { code: string; phone: string; hint: string; expires: string; attempts: number };
  visitor?: string;
  impression?: string;
  completed?: string;
  connected?: string;
  gameStarted?: string;
  ended?: string;
  board?: GameBoard;
  result?: {
    score: number;
    segment?: number;
    voucher?: string;
    reason?: 'moves' | 'stock' | 'no-prize' | 'score';
  };
  via: string;
  demo: true;
};
export const eventNames = {
  portal_opened: 'Portal opened',
  consent_submitted: 'Consent submitted',
  wifi_connection_simulated: 'WiFi connected (simulation)',
  campaign_impression: 'Campaign impression',
  video_started: 'Sponsored video started',
  video_completed: 'Sponsored content completed',
  game_started: 'Game started',
  game_completed: 'Game completed',
  social_link_clicked: 'Sponsor link visited',
  voucher_claimed: 'Voucher claimed',
  voucher_redeemed: 'Voucher redeemed',
  session_ended: 'Session ended',
} as const;
export type EventType = keyof typeof eventNames;
export type Event = {
  id: string;
  session: string;
  store: string;
  campaign: string;
  sponsor: string;
  type: EventType;
  at: string;
  meta?: Record<string, string | number>;
  demo: true;
};
export type Asset = { id: string; name: string; category: string; url: string; kind: 'image' | 'video' };
export type History = {
  date: string;
  store: string;
  campaign: string;
  users: number;
  newUsers: number;
  impressions: number;
  completed: number;
  engagement: number;
  claimed: number;
  redeemed: number;
  average: number;
  qr: number;
  voucher: number;
  direct: number;
};
export type Settings = {
  welcome: string;
  terms: string;
  privacy: string;
  cta: string;
  access?: PortalAccess;
};
export type State = {
  stores: Store[];
  sponsors: Sponsor[];
  campaigns: Campaign[];
  sessions: Session[];
  vouchers: Voucher[];
  events: Event[];
  history: History[];
  assets: Asset[];
  settings: Settings;
  audit: { id: string; at: string; actor: string; action: string; subject: string }[];
  limits: Record<string, { time: number; hits: number }>;
  passwords: Record<string, string>;
  resets: Record<string, { email: string; expires: number }>;
};
export const canEdit = (role: Role) => role === 'Admin' || role === 'Presenter';
export const voucherStatus = (voucher: Voucher) =>
  voucher.status === 'Claimed' && Date.parse(voucher.expires) <= Date.now() ? 'Expired' : voucher.status;
export function dateKey(time: number) {
  return new Date(time + 7 * 3600000).toISOString().slice(0, 10);
}
export function rupiah(value: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}
export function campaignFor(campaigns: Campaign[], store: string, day = dateKey(Date.now())) {
  return campaigns
    .filter(
      (c) =>
        !c.removed &&
        c.status === 'Active' &&
        c.start <= day &&
        c.end >= day &&
        (!c.stores.length || c.stores.includes(store)),
    )
    .sort(
      (a, b) => b.priority - a.priority || b.start.localeCompare(a.start) || a.id.localeCompare(b.id),
    )[0];
}
export function publicCampaign(c: Campaign) {
  return { ...c, questions: c.questions.map(({ correct: ignored, ...question }) => question) };
}
export type PublicCampaign = ReturnType<typeof publicCampaign>;
