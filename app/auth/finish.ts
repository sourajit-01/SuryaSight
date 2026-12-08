import { NextRequest, NextResponse } from 'next/server';
import { RECOVERY_COOKIE } from './safe-next';

export function redirectInApp(request: NextRequest, path: string) {
  const response = NextResponse.redirect(new URL(path, request.url), 303);
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

export function passwordRecoveryRedirect(request: NextRequest, userId: string) {
  const response = redirectInApp(request, '/reset-password');
  response.cookies.set(RECOVERY_COOKIE, userId, {
    httpOnly: true,
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: 15 * 60,
    sameSite: 'lax',
  });
  return response;
}
