import Link from 'next/link';
import { copy, type Locale } from './copy';
import styles from './account.module.css';

export function AccountNav({ locale, active, admin }: { locale: Locale; active: 'dashboard' | 'settings' | 'admin'; admin?: boolean }) {
  const t = copy(locale);
  return <nav className={styles.spread} aria-label={locale === 'or' ? 'ଆକାଉଣ୍ଟ ନେଭିଗେସନ' : 'Account navigation'}>
    <div className={styles.row}>
      <Link className={styles.tab} aria-current={active === 'dashboard' ? 'page' : undefined} href="/dashboard">{t.dashboard}</Link>
      <Link className={styles.tab} aria-current={active === 'settings' ? 'page' : undefined} href="/settings">{t.settings}</Link>
      {admin && <Link className={styles.tab} aria-current={active === 'admin' ? 'page' : undefined} href="/admin">{t.admin}</Link>}
    </div>
    <form action="/auth/logout" method="post"><button className={styles.tiny} type="submit">{t.signout}</button></form>
  </nav>;
}
