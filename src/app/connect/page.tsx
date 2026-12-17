import { Portal } from '@/components/customer/portal';
export const metadata = { title: 'WiFi gratis FamilyMart' };
export default async function Connect({
  searchParams,
}: {
  searchParams: Promise<{
    store?: string;
    via?: string;
    preview?: string;
    banner?: string;
    form?: string;
  }>;
}) {
  const query = await searchParams;
  const demoLink = !query.store && !query.via && !query.preview;
  const banner = query.banner;
  return (
    <Portal
      store={query.store ?? 'FM-DEMO-001'}
      via={query.via === 'qr' ? 'QR code' : query.via === 'voucher' ? 'Voucher' : 'Login page'}
      preview={query.preview}
      banner={
        demoLink && (banner === 'small' || banner === 'medium' || banner === 'full') ? banner : undefined
      }
      formDemo={demoLink && query.form === 'demo'}
    />
  );
}
