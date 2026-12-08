'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AccountNav } from '../auth/account-nav';
import { accountApi } from '../auth/account-api';
import { applyLanguage } from '../auth/language';
import { copy, type Locale } from '../auth/copy';
import styles from '../auth/account.module.css';

type ProfileResult = {
  profile: { display_name: string | null; preferred_language: Locale | null } | null;
  isAdmin: boolean;
};
export function Settings({ locale, email }: { locale: Locale; email: string }) {
  const t = copy(locale);
  const [name, setName] = useState('');
  const [language, setLanguage] = useState<Locale>(locale);
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [admin, setAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    accountApi<ProfileResult>('/api/profile', {signal: controller.signal})
      .then(data => {
        setName(data.profile?.display_name ?? '');
        setLanguage(data.profile?.preferred_language ?? locale);
        setAdmin(data.isAdmin);
        setLoad('ready');
      }).catch(e => {
        if (!controller.signal.aborted) {
          setError(e instanceof Error ? e.message : t.error);
          setLoad('error');
        }
      });
    return () => controller.abort();
  }, [locale, t.error]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || load !== 'ready') return;
    setBusy(true);
    setStatus('');
    setError('');
    try {
      const data = await accountApi<ProfileResult>('/api/profile', {method:'PATCH', body:{display_name: name.trim(), preferred_language: language}});
      setName(data.profile?.display_name ?? '');
      const persisted = data.profile?.preferred_language ?? language;
      setLanguage(persisted);
      applyLanguage(persisted);
      if (persisted !== locale) { window.location.reload(); return; }
      setStatus(t.saved);
    } catch(e) { setError(e instanceof Error ? e.message : t.error); }
    finally { setBusy(false); }
  }

  return <main className={styles.page}>
    <AccountNav active="settings" locale={locale} admin={admin} />
    <div className={styles.divider} />
    <section className={styles.panel} aria-labelledby="settings-title">
      <p className="eyebrow">{locale === 'or' ? 'ଆପଣଙ୍କ ଆକାଉଣ୍ଟ' : 'Your account'}</p>
      <h1 className={styles.heading} id="settings-title">{t.settings}</h1>
      <p className={styles.subhead}>{locale === 'or' ? 'ନାମ ଓ ପସନ୍ଦର ଭାଷା ବଦଳାନ୍ତୁ।' : 'Update the name and language used on this site.'}</p>
      {load === 'loading' && <p className={styles.note} role="status">{t.loading}</p>}
      {load === 'ready' && <form className={styles.form} onSubmit={save}>
        <div><label htmlFor="profile-email">{t.email}</label><input id="profile-email" value={email} type="email" readOnly /></div>
        <div><label htmlFor="profile-name">{t.display}</label><input id="profile-name" autoComplete="nickname" maxLength={80} value={name} onChange={e=>setName(e.target.value)} /></div>
        <div><label htmlFor="profile-language">{t.language}</label><select id="profile-language" value={language} onChange={e=>setLanguage(e.target.value as Locale)}><option value="en">English</option><option value="or" lang="or">ଓଡ଼ିଆ</option></select></div>
        <button className="button" type="submit" disabled={busy}>{busy ? t.working : t.save}</button>
      </form>}
      {status && <p role="status" className={styles.success + ' ' + styles.inline}>{status}</p>}
      {error && <p role="alert" className={styles.error + ' ' + styles.inline}>{error}</p>}
    </section>
  </main>;
}
