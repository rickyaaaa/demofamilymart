import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
import './customer.css';
import './games.css';
import './responsive.css';
export const metadata: Metadata = {
  title: { default: 'FamilyMart WiFi Media Platform', template: '%s | FamilyMart WiFi Media' },
  description: 'Unofficial FamilyMart retail media platform demonstration.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
