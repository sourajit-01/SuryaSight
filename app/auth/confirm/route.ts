import type { NextRequest } from 'next/server';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { passwordRecoveryRedirect, redirectInApp } from '../finish';
import { safeNext } from '../safe-next';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get('token_hash');
  const type = params.get('type');
  const target = safeNext(params.get('next'));
  const failure = type === 'recovery' ? '/forgot-password?error=link' : '/login?error=link&next=' + encodeURIComponent(target);
  if (!tokenHash || tokenHash.length > 2048 || (type !== 'email' && type !== 'signup' && type !== 'recovery')) {
    return redirectInApp(request, failure);
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return redirectInApp(request, failure);
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error || !data.session || !data.user) return redirectInApp(request, failure);
  if (type === 'recovery') return passwordRecoveryRedirect(request, data.user.id);
  return redirectInApp(request, target);
}
