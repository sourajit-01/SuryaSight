import { getLocale, requirePageUser } from '../auth/server-ui';
import { Dashboard } from './dashboard';

export default async function DashboardPage() {
  await requirePageUser('/dashboard');
  return <Dashboard locale={await getLocale()} />;
}
