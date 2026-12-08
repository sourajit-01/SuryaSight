export const RECOVERY_COOKIE = 'suryasight-recovery';
export const LANGUAGE_COOKIE = 'suryasight-language';

export function safeNext(value?: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\r\n\x00]/.test(value)) return '/dashboard';
  try {
    const candidate = new URL(value, 'https://suryasight.invalid');
    if (candidate.origin !== 'https://suryasight.invalid') return '/dashboard';
    if (candidate.pathname === '/calculator') {
      const scenario = candidate.searchParams.get('scenario');
      if (scenario && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(scenario)) {
        return '/calculator?scenario=' + scenario;
      }
      return '/calculator';
    }
    if (['/dashboard', '/settings', '/admin'].includes(candidate.pathname)) return candidate.pathname;
  } catch {}
  return '/dashboard';
}
