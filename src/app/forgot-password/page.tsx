import { hosted } from '@/lib/database';
import { AuthForm } from '@/components/auth-form';
import { AuthLayout } from '@/components/auth-layout';
export default function Forgot() {
  return (
    <AuthLayout>
      <AuthForm mode="forgot" local={!hosted} />
    </AuthLayout>
  );
}
