import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowRight,
  BarChart3,
  Check,
  Gift,
  QrCode,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { Badge, Brand, Qr } from '@/components/ui/shared';
import { Button } from '@/components/ui/button';
import { hosted } from '@/lib/database';
import { headers } from 'next/headers';
import { publicOrigin } from '@/lib/auth';
import { shareableOrigin } from '@/lib/model';
export default async function Home() {
  const h = await headers();
  const origin = publicOrigin(
    (h.get('x-forwarded-proto') || 'http') + '://' + (h.get('host') || 'localhost:3000'),
  );
  const portal = '/connect?store=FM-DEMO-001&via=qr';
  const mobileAccess = shareableOrigin(origin);
  return (
    <div className="launcher">
      <header className="launch-nav">
        <Brand />
        <div className="launch-nav-right">
          <Badge tone="neutral">Unofficial prototype</Badge>
          <Link href="/login">
            Admin sign in <ArrowRight size={15} />
          </Link>
        </div>
      </header>
      <main className="launch-main">
        <section className="launch-hero">
          <div className="launch-intro">
            <h1>
              FamilyMart <span>WiFi Media Platform</span>
            </h1>
            <p>
              Turn a free WiFi connection into sponsored content, in-store rewards, and measurable
              visits.
            </p>
            <div className="launch-actions">
              <Button asChild size="lg" variant="green">
                <Link href="/dashboard">
                  <BarChart3 size={18} /> Open dashboard <ArrowRight size={17} />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/connect?store=FM-DEMO-001">
                  <Smartphone size={18} /> Try customer portal
                </Link>
              </Button>
            </div>
            <div className="launch-mode">
              <span className="live-dot" />
              {hosted ? 'MySQL workspace' : 'Local demo workspace'} <span>•</span> Illustrative store and
              sponsor data
            </div>
          </div>
          <div className="launch-showcase">
            <div className="showcase-grid" />
            <div className="showcase-heading">
              <Wifi size={18} /> Customer portal <ArrowDownRight size={17} />
            </div>
            <div className="showcase-phone" aria-label="Customer portal preview">
              <div className="phone-speaker" />
              <div className="showcase-phone-content">
                <Brand compact link={false} />
                <span className="mock-store">FM-DEMO-001 · Sudirman Central</span>
                <span className="mock-wifi">
                  <Wifi size={23} />
                </span>
                <h2>
                  WiFi gratis,
                  <br />
                  pengalaman
                  <br />
                  lebih seru.
                </h2>
                <div className="mock-creative">
                  <span>
                    KOPI LOKA<small>Spin & Win</small>
                  </span>
                </div>
                <Link className="mock-connect" href="/connect?store=FM-DEMO-001">
                  Hubungkan sekarang <ArrowRight size={14} />
                </Link>
              </div>
            </div>
            <aside className="showcase-qr">
              {mobileAccess && <Qr value={origin + portal} size={110} />}
              <strong>
                <QrCode size={14} /> {mobileAccess ? 'Try on your phone' : 'Phone access'}
              </strong>
              <small>
                {mobileAccess ? 'Scan to open the demo store' : 'Set a shared URL to enable scanning'}
              </small>
            </aside>
            <div className="showcase-footer">
              <span className="live-dot" /> Store FM-DEMO-001
            </div>
          </div>
        </section>
        <section aria-label="Demonstration experience" className="launch-steps">
          {[
            [Wifi, 'Connect', 'Open the store portal and consent to a simulated WiFi session.'],
            [Gift, 'Engage & reward', 'View sponsor content, play a game, and claim a digital voucher.'],
            [
              Check,
              'Redeem & measure',
              'Validate the voucher at the cashier and watch dashboard activity update.',
            ],
          ].map(([Icon, title, body]) => {
            const StepIcon = Icon as typeof Wifi;
            return (
              <article key={String(title)}>
                <span className="step-icon">
                  <StepIcon size={20} />
                </span>
                <div>
                  <h2>{String(title)}</h2>
                  <p>{String(body)}</p>
                </div>
              </article>
            );
          })}
        </section>
      </main>
      <footer className="launch-footer">
        <span>FamilyMart WiFi Media Platform</span>
        <span>Concept demonstration · Simulated WiFi authorization</span>
      </footer>
    </div>
  );
}
