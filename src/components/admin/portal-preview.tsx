'use client';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw } from 'lucide-react';
import { Portal, type PreviewScreen } from '@/components/customer/portal';
import { Button } from '@/components/ui/button';
import {
  campaignFor,
  defaultAccess,
  publicAccess,
  publicCampaign,
  type Campaign,
  type Settings,
  type Store,
} from '@/lib/model';
import type { Workspace } from '@/lib/overview';

type PreviewProps = {
  data: Workspace;
  store?: Store;
  campaign?: Campaign;
  settings?: Settings;
  initialScreen?: PreviewScreen;
};

export function MobilePreview({
  data,
  store: selectedStore,
  campaign,
  settings = data.settings,
  initialScreen = 'welcome',
}: PreviewProps) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [screen, setScreen] = useState(initialScreen);
  const [restart, setRestart] = useState(0);
  const store =
    selectedStore ??
    data.stores.find(
      (s) => s.status === 'Active' && (!campaign?.stores.length || campaign.stores.includes(s.id)),
    );
  if (!store) return <p className="panel padded">Select an active store to preview the portal.</p>;

  const selected = campaign ?? campaignFor(data.campaigns, store.id);
  const sponsor = data.sponsors.find((s) => s.id === selected?.sponsor);
  const access = settings.access ?? defaultAccess;
  function navigate(next: PreviewScreen) {
    setScreen(next);
    host?.ownerDocument.defaultView?.scrollTo(0, 0);
  }
  return (
    <div className="mobile-preview">
      <div className="preview-controls">
        <h2>Live preview</h2>
        <select
          aria-label="Preview screen"
          value={screen}
          onChange={(event) => navigate(event.target.value as PreviewScreen)}
        >
          <option value="welcome">Welcome</option>
          <option value="consent">Sign-in</option>
          <option value="sponsor" disabled={!selected}>
            Sponsor
          </option>
          <option value="connected">Connected</option>
        </select>
        <Button
          type="button"
          variant="outline"
          size="icon"
          title="Restart preview"
          aria-label="Restart preview"
          onClick={() => {
            setRestart(restart + 1);
            navigate('welcome');
          }}
        >
          <RotateCcw size={16} />
        </Button>
      </div>
      <div className="phone-preview">
        <iframe
          srcDoc={'<!doctype html><html lang="id"><head></head><body id="portal-preview"></body></html>'}
          title="Live mobile portal preview"
          onLoad={(event) => {
            const frame = event.currentTarget.contentDocument;
            if (!frame || frame.body.id !== 'portal-preview') return;
            // Share the dashboard styles without booting a second Next.js app in the frame.
            document.querySelectorAll('link[rel="stylesheet"], style').forEach((style) => {
              frame.head.appendChild(style.cloneNode(true));
            });
            setHost(frame.body);
          }}
        />
        {host &&
          createPortal(
            <Portal
              key={[restart, store.id, JSON.stringify(publicAccess(access))].join(':')}
              store={store.code}
              via="Login page"
              draft={{
                screen,
                navigate,
                data: {
                  store: { code: store.code, name: store.name, city: store.city },
                  campaign: selected ? publicCampaign(selected) : null,
                  sponsor: sponsor
                    ? { name: sponsor.name, logo: sponsor.logo, color: sponsor.color }
                    : null,
                  settings: { ...settings, access: publicAccess(access) },
                  session: null,
                  voucher: null,
                },
              }}
            />,
            host,
          )}
      </div>
      <p>Preview only. Visits and rewards aren't recorded.</p>
    </div>
  );
}
