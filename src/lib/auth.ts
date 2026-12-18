import 'server-only';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import nodemailer from 'nodemailer';
import { hosted, Problem, snapshot, transaction } from './database';
import { findMysqlStaff, issueMysqlReset, redeemMysqlReset } from './mysql-store';
import type { Profile, Role } from './model';

const sessionCookie = 'fm-admin';
const localBootSecret = randomBytes(32).toString('hex');
const configuredSecret = process.env.APP_SECRET || process.env.LOCAL_SESSION_SECRET;
export function secret() {
  if (hosted && (!configuredSecret || configuredSecret.length < 32))
    throw new Problem('Configure a strong APP_SECRET for MySQL mode.', 503);
  return configuredSecret || localBootSecret;
}
export function digest(value: string) {
  return createHmac('sha256', secret()).update(value).digest('hex');
}
export function passwordHash(password: string, salt = randomBytes(16).toString('hex')) {
  return salt + '.' + scryptSync(password, salt, 32).toString('hex');
}
function safeEqual(a: string, b: string) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function secureCookies() {
  return (
    process.env.APP_PUBLIC_URL?.startsWith('https://') === true ||
    process.env.LOCAL_COOKIE_SECURE === 'true'
  );
}
function localAccounts() {
  return (['admin', 'presenter', 'viewer'] as const).map((key) => {
    const prefix = 'DEMO_' + key.toUpperCase();
    const role = (key[0].toUpperCase() + key.slice(1)) as Role;
    return {
      id: 'demo-' + key,
      name: key === 'admin' ? 'Demo Administrator' : 'Demo ' + role,
      role,
      email: (process.env[prefix + '_EMAIL'] || key + '@familymart.demo').toLowerCase(),
      password: process.env[prefix + '_PASSWORD'] || '',
    };
  });
}
export function demoAdminLoginAlias() {
  return process.env.DEMO_ADMIN_LOGIN_ALIAS?.trim().toLowerCase();
}
export function resolveLoginEmail(identifier: string) {
  const normalized = identifier.trim().toLowerCase();
  if (normalized && normalized === demoAdminLoginAlias())
    return (process.env.DEMO_ADMIN_EMAIL || 'admin@familymart.demo').trim().toLowerCase();
  return normalized;
}
type Credential = Profile & { hash?: string; demoPassword?: string };
async function getAccount(field: 'id' | 'email', value: string): Promise<Credential | undefined> {
  if (hosted) {
    const row = await findMysqlStaff(field, value);
    if (!row) return;
    return { id: row.id, email: row.email, name: row.name, role: row.role, hash: row.password_hash };
  }
  const user = localAccounts().find((account) => account[field] === value);
  if (!user) return;
  const { data } = await snapshot();
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    hash: data.passwords[user.email],
    demoPassword: user.password,
  };
}
const stamp = (account: Credential) => account.hash || account.demoPassword || '';
const dummyHash = passwordHash('disabled-missing-account', 'configured-accounts');
export async function profile(): Promise<Profile | null> {
  const jar = await cookies();
  const [id, expires, signature] = (jar.get(sessionCookie)?.value || '').split('.');
  if (
    !id ||
    !expires ||
    !signature ||
    !Number.isFinite(Number(expires)) ||
    Number(expires) <= Date.now()
  )
    return null;
  const account = await getAccount('id', id);
  if (
    !account ||
    !stamp(account) ||
    !safeEqual(signature, digest(id + '.' + expires + '.' + stamp(account)))
  )
    return null;
  return { id: account.id, name: account.name, email: account.email, role: account.role };
}
export async function requireProfile() {
  const user = await profile();
  if (!user) redirect('/login');
  return user;
}
export async function login(email: string, password: string, remember: boolean) {
  const account = await getAccount('email', email.toLowerCase());
  const stored = account?.hash || dummyHash;
  const hashed = safeEqual(stored, passwordHash(password, stored.split('.')[0]));
  const matches = account?.hash
    ? hashed
    : Boolean(account?.demoPassword && safeEqual(account.demoPassword, password));
  if (!account || !matches)
    throw new Problem(
      demoAdminLoginAlias()
        ? 'Username or password is incorrect.'
        : 'Email or password is incorrect.',
      401,
    );
  const duration = remember ? 2592000 : 43200;
  const token = account.id + '.' + (Date.now() + duration * 1000);
  (await cookies()).set(sessionCookie, token + '.' + digest(token + '.' + stamp(account)), {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookies(),
    path: '/',
    ...(remember ? { maxAge: duration } : {}),
  });
}
export async function logout() {
  (await cookies()).delete(sessionCookie);
}
export function publicOrigin(fallback: string) {
  const configured = process.env.APP_PUBLIC_URL;
  if (configured) return new URL(configured).origin;
  if (hosted) throw new Problem('Set APP_PUBLIC_URL in the hosting environment.', 503);
  return new URL(fallback).origin;
}
export async function forgotPassword(email: string, origin: string) {
  const account = await getAccount('email', email);
  if (hosted && !process.env.SMTP_HOST)
    throw new Problem('Recovery email is unavailable. Contact the workspace administrator.', 503);
  if (!account || !stamp(account)) return;
  const token = randomBytes(32).toString('hex');
  const key = digest('recovery:' + token);
  const expires = Date.now() + 900000;
  const url = origin + '/reset-password?token=' + token;
  if (hosted) {
    await issueMysqlReset(account.id, key, expires);
    const port = Number(process.env.SMTP_PORT || 465);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      connectionTimeout: 7000,
      greetingTimeout: 7000,
      socketTimeout: 12000,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    });
    try {
      await transport.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: account.email,
        subject: 'FamilyMart WiFi Media password reset',
        text:
          'Use this one-time password reset link within 15 minutes:\n\n' +
          url +
          '\n\nIf you did not request this, you can ignore this email.',
      });
    } catch (error) {
      console.warn('Recovery email could not be delivered.', (error as { code?: string }).code);
    }
    return;
  }
  await transaction((draft) => {
    for (const [stored, record] of Object.entries(draft.resets))
      if (record.email === account.email || record.expires <= Date.now()) delete draft.resets[stored];
    draft.resets[key] = { email: account.email, expires };
  });
  if (process.env.LOCAL_SHOW_RESET_LINK === 'true') console.info('Local reset:', url);
}
export async function resetPassword(token: string, password: string) {
  const key = digest('recovery:' + token);
  const hash = passwordHash(password);
  if (hosted) {
    if (!(await redeemMysqlReset(key, hash)))
      throw new Problem('This reset link is invalid or expired.');
  } else {
    await transaction((draft) => {
      const reset = draft.resets[key];
      if (!reset || reset.expires <= Date.now())
        throw new Problem('This reset link is invalid or expired.');
      draft.passwords[reset.email] = hash;
      delete draft.resets[key];
    });
  }
  await logout();
}
