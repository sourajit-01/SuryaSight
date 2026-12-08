import { getLocale, requirePageUser } from '../auth/server-ui';
import { Settings } from './settings';

export default async function SettingsPage() {
  const { user } = await requirePageUser('/settings');
  return <Settings locale={await getLocale()} email={user.email ?? ''} />;
}
