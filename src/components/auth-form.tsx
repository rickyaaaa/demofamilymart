'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Eye, EyeOff, CheckCircle2, Wifi, Store, Gift } from 'lucide-react';
import { Badge, Brand, ErrorState, Field } from './ui/shared';
import { Button } from './ui/button';
import { errorText, request } from '@/lib/client';

export function AuthForm({
  mode = 'login',
  local = false,
  allowUsername = false,
  token,
  invalid = false,
}: {
  mode?: 'login' | 'forgot' | 'reset';
  local?: boolean;
  allowUsername?: boolean;
  token?: string;
  invalid?: boolean;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState(invalid ? 'This recovery link is invalid or expired.' : '');
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);
  const router = useRouter();
  const acceptsUsername = mode === 'login' && allowUsername;
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      await request('/api/' + mode, { email, password, remember, token });
      if (mode === 'login') {
        router.replace('/dashboard');
        router.refresh();
        return;
      }
      setSuccess(true);
    } catch (exception) {
      setError(errorText(exception));
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="auth-shell">
      <aside className="auth-brand-panel">
        <Brand light />
        <div className="auth-graphic">
          <Wifi size={188} strokeWidth={0.7} />
          <span />
          <span />
        </div>
        <div className="auth-brand-content">
          <h2>
            FamilyMart WiFi
            <br />
            Media Platform
          </h2>
          <p>
            Manage sponsored WiFi experiences, customer engagement, and voucher redemption from one
            workspace.
          </p>
          <div className="auth-points">
            <span>
              <Store size={17} /> Multi-store campaigns
            </span>
            <span>
              <Gift size={17} /> Digital rewards
            </span>
          </div>
        </div>
        <small>Unofficial concept demonstration</small>
      </aside>
      <section className="auth-entry">
        <Link className="back-link" href="/">
          <ArrowLeft size={16} /> Demo home
        </Link>
        <div className="auth-form-wrap">
          <div className="mobile-brand">
            <Brand />
          </div>
          <Badge tone="blue">{local ? 'Local demo workspace' : 'Staff workspace'}</Badge>
          <h1>
            {mode === 'login'
              ? 'Sign in'
              : mode === 'forgot'
                ? 'Reset your password'
                : 'Choose a new password'}
          </h1>
          <p>
            {mode === 'login'
              ? 'Access campaign management and retail media analytics.'
              : mode === 'forgot'
                ? 'Enter your work email to request a recovery link.'
                : 'Use at least 12 characters.'}
          </p>
          {error && <ErrorState message={error} />}
          {success ? (
            <div className="auth-success">
              <CheckCircle2 size={24} />
              <strong>{mode === 'forgot' ? 'Recovery requested' : 'Password updated'}</strong>
              <p>
                {mode === 'forgot'
                  ? local
                    ? 'When local password recovery is enabled, the demo operator can retrieve the link from the server terminal.'
                    : 'If this email has an account, a recovery link will be sent.'
                  : 'Sign in with your new password.'}
              </p>
              <Button asChild>
                <Link href="/login">Back to sign in</Link>
              </Button>
            </div>
          ) : (
            <form className="stack" onSubmit={submit}>
              {mode !== 'reset' && (
                <Field label={acceptsUsername ? 'Email address or username' : 'Email address'}>
                  <input
                    type={acceptsUsername ? 'text' : 'email'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete={mode === 'login' ? 'username' : 'email'}
                    placeholder={acceptsUsername ? 'Email address or username' : 'you@company.com'}
                    required
                  />
                </Field>
              )}
              {mode !== 'forgot' && (
                <div className="field">
                  <label htmlFor="account-password">
                    {mode === 'reset' ? 'New password' : 'Password'}
                  </label>
                  <div className="password-field">
                    <input
                      id="account-password"
                      type={revealed ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={mode === 'reset' ? 12 : undefined}
                      autoComplete={mode === 'reset' ? 'new-password' : 'current-password'}
                      placeholder="Enter your password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setRevealed(!revealed)}
                      aria-label={revealed ? 'Hide password' : 'Show password'}
                    >
                      {revealed ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              )}
              {mode === 'login' && (
                <div className="form-between">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />{' '}
                    Remember me
                  </label>
                  <Link href="/forgot-password">Forgot password?</Link>
                </div>
              )}
              <Button type="submit" disabled={pending} size="lg">
                {pending
                  ? 'Please wait…'
                  : mode === 'login'
                    ? 'Sign in'
                    : mode === 'forgot'
                      ? 'Request recovery link'
                      : 'Update password'}
                <ArrowRight size={17} />
              </Button>
              {mode !== 'login' && (
                <Link className="back-link" href="/login">
                  <ArrowLeft size={14} /> Back to sign in
                </Link>
              )}
            </form>
          )}
        </div>
        <span className="auth-entry-foot">FamilyMart WiFi Media · Unofficial demo</span>
      </section>
    </main>
  );
}
