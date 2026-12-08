import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '../../lib/supabase/server';
import { AuthForm, type Mode } from './auth-form';
import { RECOVERY_COOKIE } from './safe-next';
import { getLocale } from './server-ui';

export type AuthPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function renderAuthPage(mode: Mode, props: AuthPageProps) {
  const [params, locale, supabase] = await Promise.all([props.searchParams, getLocale(), createSupabaseServerClient()]);
  const get = (key: string) => typeof params[key] === 'string' ? params[key] : undefined;
  if (mode === 'reset') {
    const [{ data, error }, token] = await Promise.all([
      supabase ? supabase.auth.getUser() : Promise.resolve({ data: { user: null }, error: null }),
      cookies().then(jar => jar.get(RECOVERY_COOKIE)?.value),
    ]);
    if (error || !data.user || token !== data.user.id) redirect('/forgot-password?error=link');
  }
  return <AuthForm mode={mode} configured={Boolean(supabase)} next={get('next')} locale={locale} status={get('status')} linkError={get('error') === 'link'} />;
}
