import { randomBytes, randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  digest,
  forgotPassword,
  login,
  logout,
  profile,
  publicOrigin,
  resolveLoginEmail,
  resetPassword,
  secureCookies,
} from '@/lib/auth';
import { Problem, rateLimit, snapshot, transaction } from '@/lib/database';
import { advance, cashier, journeySchema, portalView } from '@/lib/journey';
import { canEdit, type Profile, type State, type Store } from '@/lib/model';
import { overview, workspace } from '@/lib/overview';
import { campaignSchema, settingsSchema, sponsorSchema, storeSchema, text } from '@/lib/validation';

const adminCookie = 'fm-portal';
const respond = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
function failure(error: unknown) {
  if (error instanceof Problem) return respond({ error: error.message }, error.status);
  if (error instanceof z.ZodError)
    return respond(
      {
        error: error.issues
          .map((i) => (i.path.length ? i.path.join('.') + ': ' + i.message : i.message))
          .join(' '),
      },
      400,
    );
  console.error(error);
  return respond({ error: 'The request could not be completed. Please try again.' }, 500);
}
function requireWrite(user: Profile) {
  if (!canEdit(user.role))
    throw new Problem('This operation requires an Admin or Presenter account.', 403);
}
function audit(draft: State, user: Profile, action: string, subject: string) {
  draft.audit.push({
    id: randomUUID(),
    at: new Date().toISOString(),
    actor: user.email,
    action,
    subject,
  });
}
async function browserToken() {
  const jar = await cookies();
  const token = jar.get(adminCookie)?.value;
  if (token && /^[a-f0-9]{64}$/.test(token)) return token;
  const value = randomBytes(32).toString('hex');
  jar.set(adminCookie, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookies(),
    path: '/',
    maxAge: 86400,
  });
  return value;
}
function reqKey(request: Request) {
  const ip =
    request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
  return digest('rate:' + ip);
}
const cashSchema = z.object({
  code: text.max(40).min(1),
  store: text.min(1).max(100),
  confirm: z.boolean(),
});
type Context = { params: Promise<{ action: string }> };
export async function GET(request: Request, { params }: Context) {
  try {
    const { action } = await params;
    const query = new URL(request.url).searchParams;
    const store = query.get('store') || '';
    if (action === 'portal') {
      const preview = query.get('preview') || '';
      if (preview) {
        const user = await profile();
        if (!user || !canEdit(user.role))
          throw new Problem('Sign in as a presenter to preview this campaign.', 403);
      }
      return respond(
        portalView(
          (await snapshot()).data,
          preview ? '' : digest(await browserToken()),
          store || 'FM-DEMO-001',
          preview,
        ),
      );
    }
    const user = await profile();
    if (!user) throw new Problem('Sign in to continue.', 401);
    const { data, revision } = await snapshot();
    if (action === 'analytics')
      return respond({
        overview: overview(
          data,
          store,
          [7, 30, 90].includes(Number(query.get('days'))) ? Number(query.get('days')) : 30,
          query.get('live') === 'true',
        ),
        revision,
      });
    if (action === 'workspace') {
      requireWrite(user);
      const result = workspace(data);
      return respond(
        user.role === 'Admin'
          ? result
          : {
              ...result,
              settings: {
                ...result.settings,
                access: result.settings.access && { ...result.settings.access, password: undefined },
              },
              audit: [],
              sponsors: result.sponsors.map((s) => ({ ...s, email: '', contact: '' })),
            },
      );
    }
    throw new Problem('Route not found.', 404);
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request, { params }: Context) {
  try {
    const requestOrigin = request.headers.get('origin');
    if (
      requestOrigin &&
      !new Set([new URL(request.url).origin, publicOrigin(request.url)]).has(requestOrigin)
    )
      throw new Problem('Request origin is invalid.', 403);
    const { action } = await params;
    const contentLength = Number(request.headers.get('content-length') ?? 0);
    if (contentLength > 100000) throw new Problem('Request body is too large.', 413);
    const body = await request.text();
    if (body.length > 100000) throw new Problem('Request body is too large.', 413);
    let payload: unknown;
    try {
      payload = JSON.parse(body);
    } catch {
      throw new Problem('Request body must be valid JSON.');
    }
    if (action === 'login') {
      const data = z
        .object({
          email: z.preprocess(
            (identifier) =>
              typeof identifier === 'string' ? resolveLoginEmail(identifier) : identifier,
            z.email(),
          ),
          password: z.string().max(200).min(1),
          remember: z.boolean(),
        })
        .parse(payload);
      await transaction((s) => {
        rateLimit(s, 'login-ip:' + reqKey(request), 40, 900000);
        rateLimit(s, 'login-email:' + digest(data.email), 12, 900000);
      });
      await login(data.email, data.password, data.remember);
      return respond({ ok: true });
    }
    if (action === 'logout') {
      await logout();
      return respond({ ok: true });
    }
    if (action === 'forgot') {
      const { email } = z.object({ email: z.email().transform((s) => s.toLowerCase()) }).parse(payload);
      await transaction((s) => rateLimit(s, 'forgot:' + reqKey(request), 6, 900000));
      await forgotPassword(email, publicOrigin(request.url));
      return respond({ ok: true });
    }
    if (action === 'reset') {
      const { token, password } = z
        .object({
          token: z.string().regex(/^[a-f0-9]{64}$/, 'Invalid or expired recovery link.'),
          password: z.string().min(12).max(200),
        })
        .parse(payload);
      await transaction((s) => rateLimit(s, 'reset:' + reqKey(request), 10, 900000));
      await resetPassword(token, password);
      return respond({ ok: true });
    }
    if (action === 'journey') {
      const data = journeySchema.parse(payload);
      const key = digest(await browserToken());
      const outcome = await transaction((s) => {
        rateLimit(s, 'portal-ip:' + reqKey(request), 600, 300000);
        if (data.step === 'memory_flip' || data.step === 'memory_clear' || data.step === 'puzzle_move')
          rateLimit(s, 'board:' + key, 180, 300000);
        else rateLimit(s, 'journey:' + key, 75, 300000);
        try {
          return { data: advance(s, key, data.store, data) };
        } catch (error) {
          if (error instanceof Problem)
            return { problem: { message: error.message, status: error.status } };
          throw error;
        }
      });
      if (outcome.problem) throw new Problem(outcome.problem.message, outcome.problem.status);
      return respond(outcome.data);
    }
    const user = await profile();
    if (!user) throw new Problem('Sign in to continue.', 401);
    requireWrite(user);
    if (action === 'cashier') {
      const data = cashSchema.parse(payload);
      if (!data.confirm)
        return respond(cashier((await snapshot()).data, data.code, data.store, false, user.email));
      return respond(
        await transaction((state) => cashier(state, data.code, data.store, true, user.email)),
      );
    }
    if (action === 'campaign') {
      const campaign = campaignSchema.parse(payload);
      return respond(
        await transaction((state) => {
          if (!state.sponsors.some((s) => s.id === campaign.sponsor))
            throw new Problem('Select a valid sponsor.');
          if (campaign.stores.some((id) => !state.stores.some((s) => s.id === id)))
            throw new Problem('Select valid store locations.');
          const index = state.campaigns.findIndex((c) => c.id === campaign.id && !c.removed);
          if (campaign.id && index < 0) throw new Problem('Campaign was not found.', 404);
          const updated = {
            ...campaign,
            bannerFormat: campaign.bannerFormat ?? state.campaigns[index]?.bannerFormat ?? 'medium',
            id: campaign.id || randomUUID(),
            stores: [...new Set(campaign.stores)],
          };
          if (index < 0) state.campaigns.push(updated);
          else state.campaigns[index] = updated;
          audit(state, user, index < 0 ? 'campaign_created' : 'campaign_updated', updated.id);
          return updated;
        }),
      );
    }
    if (action === 'campaign-action') {
      const { id, operation } = z
        .object({ id: text.max(100), operation: z.enum(['duplicate', 'delete', 'activate', 'pause']) })
        .parse(payload);
      return respond(
        await transaction((state) => {
          const found = state.campaigns.find((c) => c.id === id && !c.removed);
          if (!found) throw new Problem('Campaign was not found.', 404);
          let result = found;
          if (operation === 'duplicate') {
            result = {
              ...structuredClone(found),
              id: randomUUID(),
              name: found.name.slice(0, 167) + ' (copy)',
              status: 'Draft',
            };
            state.campaigns.push(result);
          }
          if (operation === 'delete') {
            found.removed = true;
            found.status = 'Completed';
          }
          if (operation === 'pause') found.status = 'Paused';
          if (operation === 'activate') found.status = 'Active';
          audit(state, user, 'campaign_' + operation, id);
          return result;
        }),
      );
    }
    if (
      action === 'sponsor' ||
      action === 'store' ||
      action === 'settings' ||
      action === 'cancel-voucher' ||
      action === 'demo-reset' ||
      action === 'asset-delete'
    ) {
      if (user.role !== 'Admin') throw new Problem('This operation requires an Admin account.', 403);
      return respond(
        await transaction((state) => {
          if (action === 'sponsor') {
            const sponsor = sponsorSchema.parse(payload);
            if (sponsor.id && !state.sponsors.some((s) => s.id === sponsor.id))
              throw new Problem('Sponsor was not found.', 404);
            const result = { ...sponsor, id: sponsor.id || randomUUID() };
            state.sponsors = state.sponsors.filter((s) => s.id !== result.id).concat(result);
            audit(state, user, 'sponsor_saved', result.id);
            return result;
          }
          if (action === 'store') {
            const store: Store = storeSchema.parse(payload);
            if (store.id && !state.stores.some((s) => s.id === store.id))
              throw new Problem('Store was not found.', 404);
            if (state.stores.some((s) => s.id !== store.id && s.code === store.code))
              throw new Problem('Store code already exists.', 409);
            const result = { ...store, id: store.id || randomUUID() };
            state.stores = state.stores.filter((s) => s.id !== result.id).concat(result);
            audit(state, user, 'store_saved', result.id);
            return result;
          }
          if (action === 'cancel-voucher') {
            const { id } = z.object({ id: text.max(100) }).parse(payload);
            const voucher = state.vouchers.find((v) => v.id === id);
            if (!voucher || voucher.status !== 'Claimed')
              throw new Problem('Only claimed vouchers can be cancelled.', 409);
            voucher.status = 'Cancelled';
            audit(state, user, 'voucher_cancelled', id);
            return { ok: true };
          }
          if (action === 'asset-delete') {
            const { id } = z.object({ id: text.max(100) }).parse(payload);
            const asset = state.assets.find((a) => a.id === id);
            if (!asset) throw new Problem('Asset was not found.', 404);
            if (
              state.campaigns.some(
                (c) =>
                  !c.removed &&
                  (c.banner === asset.url ||
                    c.video === asset.url ||
                    c.boardSettings?.puzzleImage === asset.url ||
                    c.boardSettings?.memoryImages.includes(asset.url) ||
                    c.questions.some((q) => q.image === asset.url)),
              ) ||
              state.sponsors.some((s) => s.logo === asset.url)
            )
              throw new Problem('Remove the asset from its campaign or sponsor first.', 409);
            state.assets = state.assets.filter((a) => a.id !== id);
            audit(state, user, 'asset_unlisted', id);
            return { ok: true };
          }
          if (action === 'demo-reset') {
            const { confirm } = z.object({ confirm: z.literal(true) }).parse(payload);
            if (confirm) {
              const ids = new Set(state.sessions.filter((s) => s.demo).map((s) => s.id));
              state.vouchers = state.vouchers.filter((v) => !ids.has(v.session));
              state.sessions = state.sessions.filter((s) => !s.demo);
              state.events = state.events.filter((e) => !e.demo);
              audit(state, user, 'demo_reset', 'live demonstration records');
            }
            return { ok: true };
          }
          const setting = settingsSchema.parse(payload);
          state.settings = { ...setting, access: setting.access ?? state.settings.access };
          audit(state, user, 'settings_updated', 'portal');
          return state.settings;
        }),
      );
    }
    throw new Problem('Route not found.', 404);
  } catch (error) {
    return failure(error);
  }
}
