import { Portal } from '@/components/customer/portal';
export const metadata = { title: 'WiFi gratis FamilyMart' };
export default async function Connect({
  searchParams,
}: {
  searchParams: Promise<{ store?: string; via?: string; preview?: string }>;
}) {
  const query = await searchParams;
  return (
    <Portal
      store={query.store ?? 'FM-DEMO-001'}
      via={query.via === 'qr' ? 'QR code' : query.via === 'voucher' ? 'Voucher' : 'Login page'}
      preview={query.preview}
    />
  );
}
