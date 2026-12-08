'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { copy, type Locale } from './copy';
import { safeNext } from './safe-next';
import { applyLanguage } from './language';
import styles from './account.module.css';

export type Mode = 'login' | 'signup' | 'forgot' | 'reset';

function authError(error: { code?: string; status?: number }, mode: Mode, locale: Locale) {
  const t = copy(locale);
  if (error.status === 429 || error.code?.startsWith('over_')) return t.rateLimited;
  if (mode === 'login' && ['invalid_credentials','email_not_confirmed'].includes(error.code ?? '')) return t.invalidCredentials;
  if (error.code === 'weak_password' || error.code === 'same_password') return t.invalidPassword;
  if (error.code === 'session_not_found' || error.code === 'otp_expired') return t.expired;
  return t.error;
}

export function AuthForm({ mode, next, locale, configured, status, linkError }: {
  mode: Mode; next?: string; locale: Locale; configured: boolean; status?: string; linkError?: boolean;
}) {
  const t = copy(locale);
  const target = safeNext(next);
  const query = '?next=' + encodeURIComponent(target);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(linkError ? t.expired : '');
  const [success, setSuccess] = useState(status === 'changed' ? t.changed : status === 'verified' ? t.verified : '');
  const [resetChanged, setResetChanged] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const heading = { login: t.signin, signup: t.signup, forgot: t.resetSend, reset: t.reset }[mode];
  const description = {
    login: locale === 'or' ? 'ଆପଣଙ୍କ ସଂରକ୍ଷିତ ସୌର ତୁଳନା ଖୋଲନ୍ତୁ।' : 'Open your saved solar comparisons, or sign in to save your current estimate.',
    signup: locale === 'or' ? 'ଆପଣଙ୍କ ସୌର ତୁଳନା ସଂରକ୍ଷଣ କରନ୍ତୁ।' : 'Save comparisons to your private dashboard. Verify your email to finish.',
    forgot: locale === 'or' ? 'ପାସୱାର୍ଡ ବଦଳାଇବା ପାଇଁ ଇମେଲ୍ ଲିଙ୍କ୍ ପାଆନ୍ତୁ।' : 'Request a password reset link. Open the email in the same browser when possible.',
    reset: locale === 'or' ? 'ଅତିକମରେ ଆଠଟି ଅକ୍ଷର ବ୍ୟବହାର କରନ୍ତୁ।' : 'Use at least eight characters.',
  }[mode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured || busy || resetChanged) return;
    setError('');
    setSuccess('');
    if (mode === 'reset' && password !== confirm) { setError(t.mismatch); return; }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) { setError(t.noConfig); return; }
    setBusy(true);
    try {
      if (mode === 'login') {
        const { data: session, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) { setError(authError(error, mode, locale)); return; }
        try {
          const { data } = await supabase.from('profiles').select('preferred_language').maybeSingle();
          const preferred = data?.preferred_language ?? session.user.user_metadata.preferred_language;
          if (preferred === 'en' || preferred === 'or') applyLanguage(preferred);
        } catch { /* A profile query failure must not discard a valid sign-in. */ }
        window.location.assign(target);
      } else if (mode === 'signup') {
        const callback = new URL('/auth/callback', window.location.origin);
        callback.searchParams.set('next', target);
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password, options: { emailRedirectTo: callback.href, data: { preferred_language: locale } },
        });
        if (error) { setError(authError(error, mode, locale)); return; }
        if (data.session) { window.location.assign(target); return; }
        setEmailSent(true);
        setSuccess(t.sent);
      } else if (mode === 'forgot') {
        const callback = new URL('/auth/callback', window.location.origin);
        callback.searchParams.set('intent', 'recovery');
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: callback.href });
        if (error) { setError(authError(error, mode, locale)); return; }
        setEmailSent(true);
        setSuccess(t.sent);
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) { setError(authError(error, mode, locale)); return; }
        setResetChanged(true);
        setPassword('');
        setConfirm('');
        try {
          const response = await fetch('/auth/logout', { method: 'POST', headers: { Accept: 'application/json' } });
          if (response.ok) { window.location.replace('/login?status=changed'); return; }
        } catch {}
        setSuccess(locale === 'or' ? 'ପାସୱାର୍ଡ ସଫଳତାର ସହ ବଦଳିଛି।' : 'Password updated. You are still signed in.');
      }
    } catch {
      setError(t.error);
    } finally { setBusy(false); }
  }

  return <main className={styles.auth}>
    <section className={styles.panel} aria-labelledby="auth-title">
      <p className="eyebrow">SuryaSight · {locale === 'or' ? 'ଆକାଉଣ୍ଟ' : 'Account'}</p>
      <h1 className={styles.heading} id="auth-title">{heading}</h1>
      <p className={styles.subhead}>{description}</p>
      {!configured && <p role="status" className={styles.note}>{t.noConfig} <Link className={styles.textLink} href="/calculator">{t.start}</Link></p>}
      {configured && !emailSent && !resetChanged && <form className={styles.form} onSubmit={submit}>
        {mode !== 'reset' && <div>
          <label htmlFor="auth-email">{t.email}</label>
          <input id="auth-email" name="email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={e => setEmail(e.target.value)} />
        </div>}
        {mode !== 'forgot' && <div>
          <label htmlFor="auth-password">{t.password}</label>
          <div className={styles.inputRow}>
            <input id="auth-password" name="password" type={visible ? 'text' : 'password'} minLength={mode === 'login' ? undefined : 8} maxLength={128} required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} />
            <button className={styles.tiny} type="button" onClick={() => setVisible(v => !v)} aria-controls="auth-password" aria-pressed={visible}>{visible ? t.hide : t.show}</button>
          </div>
        </div>}
        {mode === 'reset' && <div>
          <label htmlFor="auth-confirm">{t.repeat}</label>
          <input id="auth-confirm" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={128} required value={confirm} onChange={e => setConfirm(e.target.value)} />
        </div>}
        <button className="button" type="submit" disabled={busy}>{busy ? t.working : mode === 'reset' ? t.change : heading}</button>
      </form>}
      {error && <p role="alert" className={styles.error + ' ' + styles.inline}>{error}</p>}
      {success && <p role="status" className={styles.success + ' ' + styles.inline}>{success}</p>}
      {emailSent && (mode === 'signup' || mode === 'forgot') && <div className={styles.inline}><button className={styles.tiny} type="button" onClick={() => {setEmailSent(false);setSuccess('');}}>
        {locale === 'or' ? 'ଇମେଲ୍ ଠିକଣା ବଦଳାନ୍ତୁ' : 'Change email address'}
      </button></div>}
      <div className={styles.row + ' ' + styles.inline}>
        {mode === 'login' ? <>
          <Link className={styles.textLink} href={'/signup' + query}>{t.signup}</Link>
          <Link className={styles.textLink} href={'/forgot-password' + query}>{t.forgot}</Link>
        </> : <Link className={styles.textLink} href={resetChanged ? '/dashboard' : '/login' + query}>{resetChanged ? t.dashboard : t.back}</Link>}
      </div>
    </section>
  </main>;
}
