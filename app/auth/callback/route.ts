import type { NextRequest } from 'next/server';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { passwordRecoveryRedirect, redirectInApp } from '../finish';
import { safeNext } from '../safe-next';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get('code');
  const target = safeNext(params.get('next'));
  const recovery = params.get('intent') === 'recovery';
  const failure = recovery ? '/forgot-password?error=link' : '/login?error=link&next=' + encodeURIComponent(target);
  if (!code || code.length > 2048 || params.has('error')) return redirectInApp(request, failure);

  const supabase = await createSupabaseServerClient();
  if (!supabase) return redirectInApp(request, failure);
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session || !data.user) return redirectInApp(request, failure);
  // auth-js returns the PKCE redirect type at runtime, but its public
  // declaration omits that field in some versions. Never trust the URL intent alone.
  const redirectType = 'redirectType' in data && typeof data.redirectType === 'string'
    ? data.redirectType.toLowerCase() : null;
  const isRecovery = redirectType === 'password_recovery' || redirectType === 'recovery';
  if (isRecovery) return passwordRecoveryRedirect(request, data.user.id);
  if (recovery) {
    await supabase.auth.signOut({ scope: 'local' });
    return redirectInApp(request, failure);
  }
  return redirectInApp(request, target);
}
