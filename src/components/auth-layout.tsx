import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ThemeScope, ThemeToggle } from '@/components/theme';
import { Brand } from '@/components/ui/shared';
import styles from './auth-layout.module.css';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <ThemeScope>
      <div className={styles.page}>
        <figure className={styles.photo}>
          {/* The photo is sized by its height, so its width is 1.5 times the viewport height. */}
          <img
            src="/creative/familymart-storefront-front-1200.webp"
            srcSet="/creative/familymart-storefront-front-768.webp 768w, /creative/familymart-storefront-front-1200.webp 1200w"
            sizes="(max-width: 860px), (orientation: portrait) 100vw, 150vh"
            width={1200}
            height={800}
            alt="FamilyMart storefront in Indonesia with its green and blue sign above the entrance"
            fetchPriority="high"
          />
          <figcaption>Sponsored WiFi, rewards and store results in one workspace.</figcaption>
        </figure>
        <div className={styles.sheet}>
          <header className={styles.top}>
            <Brand link={false} />
            <div className={styles.actions}>
              <ThemeToggle />
              <Link className={styles.home} href="/">
                <ArrowLeft size={16} aria-hidden="true" /> Demo home
              </Link>
            </div>
          </header>
          <main className={styles.main}>{children}</main>
          <footer className={styles.footer}>Unofficial concept demo</footer>
        </div>
      </div>
    </ThemeScope>
  );
}
