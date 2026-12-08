'use client';

import type { Locale } from './copy';

export function applyLanguage(locale: Locale) {
  try { localStorage.setItem('suryasight:language', locale); } catch {}
  document.cookie = 'suryasight-language=' + locale + '; Path=/; Max-Age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
}
