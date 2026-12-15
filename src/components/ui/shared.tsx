'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Dialog } from 'radix-ui';
import QRCode from 'qrcode';
import { CircleAlert, Inbox, LoaderCircle, X } from 'lucide-react';
import { Button } from './button';
export function Brand({
  compact = false,
  light = false,
  link = true,
}: {
  compact?: boolean;
  light?: boolean;
  link?: boolean;
}) {
  const content = (
    <>
      <span className="brand-mark" aria-hidden="true" />
      <span className={compact ? 'brand-text brand-compact-text' : 'brand-text'}>
        <strong>FamilyMart</strong>
        {!compact && <small>WiFi Media Platform</small>}
      </span>
    </>
  );
  return link ? (
    <Link
      className={'brand ' + (light ? 'brand-light' : '')}
      aria-label="FamilyMart WiFi Media Platform home"
      href="/"
    >
      {content}
    </Link>
  ) : (
    <span className={'brand ' + (light ? 'brand-light' : '')}>{content}</span>
  );
}
export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  const key = tone ?? (typeof children === 'string' ? children.toLowerCase() : 'neutral');
  const color =
    (
      {
        active: 'green',
        redeemed: 'blue',
        claimed: 'green',
        completed: 'blue',
        paused: 'amber',
        scheduled: 'blue',
        offline: 'red',
        cancelled: 'red',
        expired: 'neutral',
        draft: 'neutral',
      } as Record<string, string>
    )[key] || key;
  return (
    <span className={'badge badge-' + color}>
      <span />
      {children}
    </span>
  );
}
export function ErrorState({ message }: { message: string }) {
  return (
    <div className="notice notice-error" role="alert">
      <CircleAlert size={17} />
      <span>{message}</span>
    </div>
  );
}
export function Empty({
  title = 'Nothing to show yet',
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Inbox size={23} />
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}
export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <span className="loading" role="status">
      <LoaderCircle size={18} />
      {label}
    </span>
  );
}
export function Qr({
  value,
  label = 'Scan to open the customer portal',
  size = 112,
}: {
  value: string;
  label?: string;
  size?: number;
}) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let current = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#14283b', light: '#ffffff' },
    })
      .then((url) => {
        if (current) setSrc(url);
      })
      .catch(() => {
        if (current) setSrc('');
      });
    return () => {
      current = false;
    };
  }, [value, size]);
  return src ? (
    <img className="qr" src={src} width={size} height={size} alt={label} />
  ) : (
    <span className="qr" style={{ width: size, height: size }} aria-label={label} />
  );
}
export function Confirm({
  open,
  onClose,
  title,
  description,
  accept = 'Confirm',
  pending = false,
  onAccept,
  danger = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  accept?: string;
  pending?: boolean;
  onAccept: () => void;
  danger?: boolean;
}) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          <div className="row-buttons">
            <Button variant="outline" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button variant={danger ? 'danger' : 'default'} onClick={onAccept} disabled={pending}>
              {pending ? 'Working…' : accept}
            </Button>
          </div>
          <Dialog.Close aria-label="Close" className="dialog-close" disabled={pending}>
            <X size={20} />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Field({
  label,
  children,
  help,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  help?: string;
  wide?: boolean;
}) {
  return (
    <div className={'field ' + (wide ? 'field-wide' : '')}>
      <label>
        <span>{label}</span>
        {children}
      </label>
      {help && <small>{help}</small>}
    </div>
  );
}
export function Title({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-title">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="title-actions">{children}</div>}
    </header>
  );
}
