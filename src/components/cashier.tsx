'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Camera, CheckCircle2, ScanLine, Ticket, X } from 'lucide-react';
import { Badge, Brand, Confirm, ErrorState, Field } from './ui/shared';
import { Button } from './ui/button';
import { request, errorText } from '@/lib/client';
import { canEdit, rupiah, type Profile, type Store, type Voucher } from '@/lib/model';

type CashVoucher = Omit<Voucher, 'status' | 'session'> & { status: Voucher['status'] | 'Expired' };
export function Cashier({
  user,
  stores,
  initialStore,
  initialCode,
}: {
  user: Profile;
  stores: Store[];
  initialStore?: string;
  initialCode?: string;
}) {
  const [store, setStore] = useState(
    stores.find((s) => s.id === initialStore || s.code === initialStore)?.id || stores[0]?.id || '',
  );
  const [code, setCode] = useState(initialCode ?? '');
  const [voucher, setVoucher] = useState<CashVoucher | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!scanning || !video.current) return;
    let live = true,
      stop = () => {};
    const element = video.current;
    import('@zxing/browser')
      .then(async ({ BrowserMultiFormatReader }) => {
        if (!live) return;
        const scanner = new BrowserMultiFormatReader();
        const control = await scanner.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } }, audio: false },
          element,
          (result, ignored, controls) => {
            if (!result || !live) return;
            const value = result.getText().trim().toUpperCase();
            if (!/^FM-[A-F0-9]{10}$/.test(value)) return;
            controls.stop();
            setCode(value);
            setVoucher(null);
            setScanning(false);
          },
        );
        stop = () => control.stop();
        if (!live) stop();
      })
      .catch(() => {
        if (live) {
          setError('Camera is unavailable. Enter the voucher code manually.');
          setScanning(false);
        }
      });
    return () => {
      live = false;
      stop();
      const stream = element.srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [scanning]);
  async function validate(event?: FormEvent, commit = false) {
    event?.preventDefault();
    setPending(true);
    setError('');
    try {
      const result = await request<CashVoucher>('/api/cashier', { code, store, confirm: commit });
      setVoucher(result);
    } catch (e) {
      setError(errorText(e));
      if (!commit) setVoucher(null);
    } finally {
      setPending(false);
      setConfirm(false);
    }
  }
  return (
    <main className="cashier-page">
      <header className="cashier-header">
        <Brand />
        <Badge tone="blue">Cashier demo</Badge>
      </header>
      <div className="cashier-main">
        <Link className="back-link" href="/dashboard/vouchers">
          <ArrowLeft size={16} /> Back to vouchers
        </Link>
        <div className="cash-heading">
          <span className="portal-icon">
            <ScanLine size={30} />
          </span>
          <h1>Redeem a voucher</h1>
          <p>Scan the customer’s QR or barcode, or enter the voucher code.</p>
        </div>
        {!canEdit(user.role) ? (
          <ErrorState message="Only Admin and Presenter accounts can validate or redeem vouchers." />
        ) : (
          <>
            {error && <ErrorState message={error} />}
            <form className="panel padded stack" onSubmit={validate}>
              <Field label="Redemption store">
                <select
                  required
                  value={store}
                  onChange={(e) => {
                    setStore(e.target.value);
                    setVoucher(null);
                  }}
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {s.code}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Voucher code">
                <input
                  required
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setVoucher(null);
                  }}
                  autoComplete="off"
                  placeholder="FM-XXXXXXXXXX"
                />
              </Field>
              {scanning && <video className="scan-preview" ref={video} muted playsInline />}
              <div className="cash-actions">
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => {
                    setError('');
                    setScanning(!scanning);
                  }}
                >
                  {scanning ? <X size={17} /> : <Camera size={17} />}{' '}
                  {scanning ? 'Close camera' : 'Scan with camera'}
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending ? 'Checking…' : 'Validate voucher'}
                </Button>
              </div>
            </form>
            {voucher && (
              <article className="panel padded cash-result">
                <div className="panel-header flush">
                  <h2>{voucher.title}</h2>
                  <Badge>{voucher.status}</Badge>
                </div>
                <p className="cash-value">
                  <Ticket size={22} />
                  {voucher.rewardType === 'Free item'
                    ? 'Free item'
                    : voucher.rewardType === 'Percentage discount'
                      ? voucher.value + '%'
                      : rupiah(voucher.value)}
                </p>
                <dl className="detail-list">
                  <div>
                    <dt>Code</dt>
                    <dd>{voucher.code}</dd>
                  </div>
                  <div>
                    <dt>Expires</dt>
                    <dd>
                      {new Date(voucher.expires).toLocaleDateString('en-GB', {
                        timeZone: 'Asia/Jakarta',
                      })}
                    </dd>
                  </div>
                </dl>
                <p>{voucher.terms}</p>
                {voucher.status === 'Claimed' && (
                  <Button variant="green" size="lg" onClick={() => setConfirm(true)}>
                    Confirm redemption
                  </Button>
                )}
                {voucher.status === 'Redeemed' && (
                  <div className="notice notice-success" role="status">
                    <CheckCircle2 size={18} /> Voucher redeemed ·{' '}
                    {new Date(voucher.redeemed ?? Date.now()).toLocaleString('en-GB', {
                      timeZone: 'Asia/Jakarta',
                    })}{' '}
                    WIB
                  </div>
                )}
              </article>
            )}
          </>
        )}
        <p className="data-footnote">
          Voucher validation uses the shared demo workspace. POS is simulated.
        </p>
      </div>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Redeem this voucher?"
        description="This records the selected store and marks the voucher as used."
        accept="Redeem voucher"
        onAccept={() => validate(undefined, true)}
        pending={pending}
      />
    </main>
  );
}
