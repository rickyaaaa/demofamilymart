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
        <div className={styles.photo} role="img" aria-label="FamilyMart store sign in Bekasi" />
        <div className={styles.panel}>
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
          <footer className={styles.footer}>
            <span>Unofficial concept demo</span>
            <span>
              Photo:{' '}
              <a href="https://commons.wikimedia.org/wiki/File:FamilyMart_Grand_Galaxy_City.jpg">
                Alif Mikail
              </a>
              , <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, cropped
            </span>
          </footer>
        </div>
      </div>
    </ThemeScope>
  );
}
