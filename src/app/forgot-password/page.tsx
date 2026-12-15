import { hosted } from '@/lib/database';
import { AuthForm } from '@/components/auth-form';
export default function Forgot() {
  return <AuthForm mode="forgot" local={!hosted} />;
}
