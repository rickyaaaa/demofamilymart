import { z } from 'zod';
import { accessMethods, bannerFormats, gameNames, profileFields, statuses } from './model';
export const text = z.string().trim();
export const word = text.min(1).max(180);
export const long = text.max(4000);
export const id = word.max(100);
export const url = text
  .max(1000)
  .refine((s) => s === '' || /^https?:\/\/[^\s]+$/i.test(s), 'Use an HTTP or HTTPS URL.');
export const asset = text
  .max(1000)
  .refine(
    (s) => s.startsWith('/creative/') || s.startsWith('/api/assets/') || url.safeParse(s).success,
    'Use a valid asset URL.',
  );
const num = (min: number, max: number) => z.number().int().min(min).max(max);
const question = z
  .object({
    prompt: word,
    options: z.array(word).min(2).max(6),
    correct: num(0, 5),
    hint: long,
    image: asset,
  })
  .refine((q) => q.correct < q.options.length, 'Select a valid answer.');
const prize = z.object({ label: word, value: num(0, 1e8), weight: num(0, 100000) });
const isoDay = text.regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(value);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value;
});
export const campaignSchema = z
  .object({
    id: text.max(100),
    name: word,
    sponsor: id,
    description: long,
    type: word,
    start: isoDay,
    end: isoDay,
    stores: z.array(id).max(250),
    status: z.enum(statuses),
    priority: num(0, 1000),
    banner: asset,
    bannerFormat: z.enum(bannerFormats).optional(),
    video: asset,
    seconds: num(5, 15),
    game: z.enum(Object.keys(gameNames) as [keyof typeof gameNames, ...(keyof typeof gameNames)[]]),
    questions: z.array(question).max(20),
    prizes: z.array(prize).max(10),
    minScore: num(0, 20),
    boardSettings: z
      .object({
        memoryMaxMoves: num(8, 48),
        memoryImages: z.array(asset).max(8),
        puzzleMaxMoves: num(4, 80),
        puzzleShuffleMoves: num(4, 30),
        puzzleImage: asset,
      })
      .optional(),
    rewardName: word,
    amount: num(0, 1e8),
    rewardType: z.enum(['Fixed discount', 'Percentage discount', 'Free item']),
    quantity: num(0, 1e7),
    validity: num(1, 365),
    terms: long,
    social: z.array(z.object({ label: word, url: url.min(1) })).max(10),
    cta: word,
    target: num(0, 1e9),
    maxParticipants: num(1, 1e7),
  })
  .refine((c) => c.start <= c.end, 'End date must follow start date.')
  .refine(
    (c) =>
      !['spin', 'scratch'].includes(c.game) ||
      (c.prizes.length >= (c.game === 'spin' ? 2 : 1) && c.prizes.some((p) => p.weight > 0)),
    'Configure prizes with a positive total weight (at least two for the wheel).',
  )
  .refine(
    (c) =>
      c.game !== 'puzzle' ||
      !c.boardSettings ||
      c.boardSettings.puzzleShuffleMoves <= c.boardSettings.puzzleMaxMoves,
    'Puzzle shuffle steps cannot exceed the move limit.',
  )
  .refine(
    (c) =>
      !['quiz', 'guess'].includes(c.game) ||
      (c.questions.length > 0 && c.minScore <= c.questions.length),
    'Configure questions and a valid minimum score.',
  )
  .refine(
    (c) =>
      c.rewardType !== 'Percentage discount' ||
      (c.amount <= 100 && c.prizes.every((p) => p.value <= 100)),
    'Percentage values must be between 0 and 100.',
  );
export const sponsorSchema = z.object({
  id: text.max(100),
  name: word,
  category: word,
  color: text.regex(/^#[0-9a-f]{6}$/i),
  logo: asset,
  description: long,
  contact: text.max(120),
  email: z.union([z.email(), z.literal('')]),
  website: url,
  social: url,
  plan: z.enum(['Basic', 'Engage', 'Premium']),
});
export const storeSchema = z.object({
  id: text.max(100),
  code: text.regex(/^[A-Z0-9-]{3,35}$/),
  name: word,
  address: long,
  city: word,
  region: word,
  status: z.enum(['Active', 'Offline']),
  gateway: word,
});
const surveyQuestion = z.object({
  prompt: z.string().trim().min(3, 'Each survey question needs text.').max(140),
  options: z
    .array(z.string().trim().min(1).max(60))
    .min(2, 'Each survey question needs at least two answers.')
    .max(5, 'Use at most five answers per question.'),
});
const accessSchema = z
  .object({
    methods: z.array(z.enum(accessMethods)).min(1).max(accessMethods.length),
    defaultMethod: z.enum(accessMethods),
    password: z.string().trim().max(32, 'Use at most 32 characters for the venue password.').optional(),
    survey: z.array(surveyQuestion).max(3, 'Use at most three survey questions.').optional(),
    profile: z
      .object({ fields: z.array(z.enum(profileFields)).max(profileFields.length), otp: z.boolean() })
      .optional(),
  })
  .refine(({ methods }) => new Set(methods).size === methods.length, 'Each method must be unique.')
  .refine(({ methods, defaultMethod }) => methods.includes(defaultMethod), 'Enable the default method.')
  .refine(
    ({ methods, password }) => !methods.includes('password') || (password?.length ?? 0) >= 4,
    'Set a venue password of at least 4 characters.',
  )
  .refine(
    ({ methods, survey }) => !methods.includes('survey') || (survey?.length ?? 0) > 0,
    'Add at least one survey question.',
  )
  .refine(
    ({ methods, profile }) => !methods.includes('profile') || (profile?.fields.length ?? 0) > 0,
    'Choose at least one profile field.',
  )
  .refine(
    ({ profile }) => !profile?.otp || profile.fields.includes('phone'),
    'SMS verification needs the phone number field.',
  );
export const settingsSchema = z.object({
  welcome: word,
  terms: long,
  privacy: long,
  cta: word,
  access: accessSchema.optional(),
});
