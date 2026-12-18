import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
import './customer.css';
import './games.css';
import './responsive.css';
import { themeScript } from '@/lib/theme';
export const metadata: Metadata = {
  title: { default: 'FamilyMart WiFi Media Platform', template: '%s | FamilyMart WiFi Media' },
  description: 'Unofficial FamilyMart retail media platform demonstration.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
