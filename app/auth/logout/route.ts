import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { redirectInApp } from '../finish';
import { RECOVERY_COOKIE } from '../safe-next';

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Sign out must be requested from this site.' }, { status: 403 });
  }
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error && error.name !== 'AuthSessionMissingError') {
      return NextResponse.json({ error: 'Sign-out did not complete. Please try again.' }, { status: 502 });
    }
  }
  const response = request.headers.get('accept')?.includes('application/json')
    ? NextResponse.json({ signedOut: true }, { headers: { 'Cache-Control': 'no-store' } })
    : redirectInApp(request, '/');
  response.cookies.delete(RECOVERY_COOKIE);
  return response;
}
