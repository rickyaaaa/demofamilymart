import { Activity, ArrowLeft, Gift, Store } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { Brand } from '@/components/ui/shared';
import { demoAdminLoginAlias, profile } from '@/lib/auth';
import { hosted } from '@/lib/database';
import styles from './login.module.css';

export default async function Login() {
  if (await profile()) redirect('/dashboard');

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.identity}>
            <Brand compact link={false} />
            <span className={styles.productName}>WiFi Media Platform</span>
          </div>
          <Link className={styles.homeLink} href="/">
            <ArrowLeft size={15} aria-hidden="true" /> Demo home
          </Link>
        </div>
      </header>

      <main className={styles.content}>
        <div className={styles.storefront}>
          <div className={styles.intro}>
            <h2>
              <span>FamilyMart WiFi</span>
              Media Platform
            </h2>
            <p>
              Manage sponsored WiFi campaigns, customer engagement, and voucher redemption in one workspace.
            </p>
            <ul className={styles.features}>
              <li>
                <Store size={17} aria-hidden="true" /> Multi-store campaigns
              </li>
              <li>
                <Activity size={17} aria-hidden="true" /> Live analytics
              </li>
              <li>
                <Gift size={17} aria-hidden="true" /> Digital rewards
              </li>
            </ul>
          </div>
          <img
            className={styles.photo}
            src="/creative/familymart-storefront-768.webp"
            srcSet="/creative/familymart-storefront-768.webp 768w, /creative/familymart-storefront-1536.webp 1536w"
            sizes="(max-width: 600px) calc(100vw - 32px), (max-width: 820px) 480px, (max-width: 1250px) 55vw, 704px"
            width={1536}
            height={1024}
            alt="Illustrative FamilyMart storefront with a blue and green sign and glass entrance"
            fetchPriority="high"
          />
        </div>

        <div className={styles.formSlot}>
          <AuthForm local={!hosted} allowUsername={Boolean(demoAdminLoginAlias())} />
        </div>
      </main>

      <footer className={styles.footer}>FamilyMart WiFi Media · Unofficial demo</footer>
    </div>
  );
}
