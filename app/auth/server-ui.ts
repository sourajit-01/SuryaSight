import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { LANGUAGE_COOKIE, safeNext } from './safe-next';
import { createSupabaseServerClient } from '../../lib/supabase/server';
import type { Locale } from './copy';

export async function getLocale(): Promise<Locale> {
  return (await cookies()).get(LANGUAGE_COOKIE)?.value === 'or' ? 'or' : 'en';
}

export async function requirePageUser(next: string) {
  const supabase = await createSupabaseServerClient();
  const login = '/login?next=' + encodeURIComponent(safeNext(next));
  if (!supabase) redirect(login);
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect(login);
  return { supabase, user: data.user };
}
