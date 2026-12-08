import { redirect } from 'next/navigation';
import { userIsAdmin } from '../../lib/supabase/server';
import { getLocale, requirePageUser } from '../auth/server-ui';
import { PresetAdmin } from './presets';

export default async function AdminPage() {
  const { supabase, user } = await requirePageUser('/admin');
  if (!await userIsAdmin(supabase, user.id)) redirect('/dashboard');
  return <PresetAdmin locale={await getLocale()} />;
}
