'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ENGINE_VERSION, TARIFF_PRESET_VERSION, type SolarInput, type SolarEstimate } from '../../lib/solar';
import { AccountNav } from '../auth/account-nav';
import { accountApi } from '../auth/account-api';
import { copy, type Locale } from '../auth/copy';
import styles from '../auth/account.module.css';

type SavedScenario = {
  id: string;
  title: string;
  location_label: string;
  created_at: string;
  updated_at: string;
  latest: {
    version: number;
    input: SolarInput;
    output: SolarEstimate;
    engine_version: string;
    tariff_preset_version: string;
    data_mode: string;
  } | null;
};
type Sort = 'updated' | 'name' | 'benefit';
const billBenefit = (s: SavedScenario) => Math.max(...(s.latest?.output?.options?.map(o => o.annual.billBenefit) ?? [0]));
const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
const date = (d: string) => new Intl.DateTimeFormat('en-IN', {dateStyle: 'medium', timeZone: 'Asia/Kolkata'}).format(new Date(d));
const oldEngine = (s: SavedScenario) => Boolean(s.latest && s.latest.engine_version !== ENGINE_VERSION);
const oldDemoPreset = (s: SavedScenario) => Boolean(s.latest?.tariff_preset_version?.startsWith('demo') && s.latest?.tariff_preset_version !== TARIFF_PRESET_VERSION);

export function Dashboard({locale}: {locale: Locale}) {
  const t = copy(locale);
  const [scenarios, setScenarios] = useState<SavedScenario[] | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('updated');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [comparison, setComparison] = useState<string[]>([]);
  const [admin, setAdmin] = useState(false);
  const [retry, setRetry] = useState(0);
  const compareTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    accountApi<{ scenarios: SavedScenario[] }>('/api/scenarios', { signal: controller.signal })
      .then(data => setScenarios(data.scenarios))
      .catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : t.error); });
    accountApi<{isAdmin: boolean}>('/api/profile', { signal: controller.signal })
      .then(data => setAdmin(data.isAdmin))
      .catch(() => {});
    return () => controller.abort();
  }, [t.error, retry]);

  const visible = useMemo(() => (scenarios ?? []).filter(s => (s.title + ' ' + s.location_label).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b) => {
    if (sort === 'name') return a.title.localeCompare(b.title);
    if (sort === 'benefit') return billBenefit(b)-billBenefit(a);
    return b.updated_at.localeCompare(a.updated_at);
  }), [scenarios, query, sort]);
  const compared = comparison.map(id => scenarios?.find(s => s.id === id)).filter((s): s is SavedScenario => Boolean(s));

  async function change(s: SavedScenario, operation: 'rename' | 'duplicate' | 'delete') {
    if (busy) return;
    if (operation === 'delete' && !window.confirm(t.deleteTitle + '\n' + s.title)) return;
    setStatus('');
    setError('');
    setBusy(s.id);
    try {
      const url = '/api/scenarios/' + encodeURIComponent(s.id);
      if (operation === 'delete') {
        await accountApi(url, { method: 'DELETE' });
        setScenarios(list => list?.filter(x => x.id !== s.id) ?? null);
        setSelected(list => list.filter(id => id !== s.id));
        setComparison(list => list.filter(id => id !== s.id));
      } else {
        const data = operation === 'duplicate'
          ? await accountApi<{ scenario?: SavedScenario }>('/api/scenarios', { method: 'POST', body: { duplicateId: s.id, title: s.title.slice(0, 73) + ' (copy)' } })
          : await accountApi<{ scenario?: SavedScenario }>(url, { method: 'PATCH', body: {title: name.trim()} });
        const saved = data.scenario;
        if (saved) setScenarios(list => [saved, ...(list ?? []).filter(x => x.id !== saved.id)]);
        else setRetry(v => v + 1);
        setEditing(null);
      }
      setStatus(t.saved);
    } catch(e) { setError(e instanceof Error ? e.message : t.error); }
    finally { setBusy(null); }
  }

  function toggle(id: string) {
    setSelected(old => old.includes(id) ? old.filter(x => x !== id) : old.length < 2 ? [...old,id] : old);
  }

  return <main className={styles.page}>
    <AccountNav locale={locale} active="dashboard" admin={admin} />
    <div className={styles.divider} />
    <div className={styles.spread}>
      <div>
        <p className="eyebrow">{locale === 'or' ? 'ଆପଣଙ୍କ ଡ୍ୟାସବୋର୍ଡ' : 'Your dashboard'}</p>
        <h1 className={styles.heading}>{t.dashboard}</h1>
        <p className={styles.subhead}>{locale === 'or' ? 'ଆପଣଙ୍କ ଘର ପାଇଁ ସଂରକ୍ଷିତ ସୌର ତୁଳନା।' : 'Reopen an original estimate, compare two saved results, or download their monthly figures.'}</p>
      </div>
      <Link href="/calculator" className="button">{t.start}</Link>
    </div>
    {error && <p role="alert" className={styles.error}>{error} {scenarios === null && <button className={styles.tiny} type="button" onClick={() => {setError('');setRetry(x => x + 1);}}>{locale === 'or' ? 'ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ' : 'Try again'}</button>}</p>}
    {status && <p role="status" className={styles.success}>{status}</p>}
    {scenarios === null ? (!error && <p role="status" className={styles.note}>{t.loading}</p>)
      : scenarios.length === 0 ? <p className={styles.note}>{t.empty} <Link className={styles.textLink} href="/calculator?sample=1">{locale === 'or' ? 'ଉଦାହରଣ ଦେଖନ୍ତୁ' : 'Try the sample household'}</Link></p>
      : <>
        <div className={styles.tools}>
          <div><label htmlFor="search-scenarios">{t.search}</label><input id="search-scenarios" className={styles.field} type="search" value={query} onChange={e => setQuery(e.target.value)}/></div>
          <div><label htmlFor="sort-scenarios">{locale === 'or' ? 'କ୍ରମ' : 'Sort by'}</label>
            <select id="sort-scenarios" className={styles.field} value={sort} onChange={e => setSort(e.target.value as Sort)}>
              <option value="updated">{locale === 'or' ? 'ଶେଷ ପରିବର୍ତ୍ତନ' : 'Recently updated'}</option>
              <option value="name">{locale === 'or' ? 'ନାମ' : 'Name'}</option>
              <option value="benefit">{locale === 'or' ? 'ବାର୍ଷିକ ବିଲ୍ ସଞ୍ଚୟ' : 'Annual bill benefit'}</option>
            </select>
          </div>
          <button className={styles.tiny} type="button" disabled={selected.length !== 2} onClick={() => {setComparison(selected); requestAnimationFrame(() => compareTitle.current?.focus());}}>{t.compare} ({selected.length}/2)</button>
        </div>
        {compared.length === 2 && <section className={styles.stack + ' ' + styles.inline} aria-labelledby="compare-scenarios">
          <div className={styles.spread}><h2 id="compare-scenarios" ref={compareTitle} tabIndex={-1}>{locale === 'or' ? 'ସଂରକ୍ଷିତ ଫଳାଫଳ ତୁଳନା' : 'Compare saved results'}</h2><button className={styles.tiny} type="button" onClick={() => setComparison([])}>{t.cancel}</button></div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption>{locale === 'or' ? 'ସଂରକ୍ଷିତ ଆକଳନ' : 'Original estimates under each scenario’s assumptions'}</caption>
              <thead><tr><th scope="col">{locale === 'or' ? 'ମାପ' : 'Measure'}</th>{compared.map(s => <th scope="col" key={s.id}>{s.title} (v{s.latest?.version ?? '–'})</th>)}</tr></thead>
              <tbody>
                <tr><th scope="row">System sizes</th>{compared.map(s => <td key={s.id}>{s.latest?.output.options.map(o => o.system.sizeKw + ' kW').join(' / ') ?? '—'}</td>)}</tr>
                <tr><th scope="row">Annual bill benefit</th>{compared.map(s => <td key={s.id}>{s.latest?.output.options.map(o => money(o.annual.billBenefit)).join(' / ') ?? '—'}</td>)}</tr>
                <tr><th scope="row">Net annual benefit</th>{compared.map(s => <td key={s.id}>{s.latest?.output.options.map(o => money(o.annual.netBenefit)).join(' / ') ?? '—'}</td>)}</tr>
                <tr><th scope="row">Simple payback</th>{compared.map(s => <td key={s.id}>{s.latest?.output.options.map(o => o.paybackYears === null ? 'No payback' : o.paybackYears.toFixed(1) + ' years').join(' / ') ?? '—'}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </section>}
        {visible.length === 0 && <p className={styles.note}>{t.noMatch}</p>}
        <div className={styles.group + ' ' + styles.inline}>
          {visible.map(s => <article className={styles.card} key={s.id}>
            <div className={styles.spread}>
              <h2>{s.title}</h2>
              <label className={styles.filterLabel}><input aria-label={t.compare + ': ' + s.title} type="checkbox" checked={selected.includes(s.id)} disabled={!selected.includes(s.id) && selected.length >= 2} onChange={() => toggle(s.id)} /> {locale === 'or' ? 'ବାଛନ୍ତୁ' : 'Select'}</label>
            </div>
            <small>{s.location_label || 'Odisha'} · {date(s.updated_at)} · v{s.latest?.version ?? '–'}</small>
            {s.latest && <dl className={styles.metrics}>{s.latest.output.options.map((o,i) => <div key={i}><dt>{o.system.sizeKw} kW · {locale === 'or' ? 'ବାର୍ଷିକ ବିଲ୍ ସଞ୍ଚୟ' : 'Annual bill benefit'}</dt><dd>{money(o.annual.billBenefit)}</dd></div>)}</dl>}
            {s.latest && <p className={styles.inline}><span className={styles.badge}>{s.latest.data_mode}</span> <small>{s.latest.engine_version}</small></p>}
            {(oldEngine(s) || oldDemoPreset(s)) && <p className={styles.note + ' ' + styles.inline}>This result uses earlier assumptions. Recalculate only if you want a new version.</p>}
            <div className={styles.actions}>
              <Link className={styles.tiny} href={'/calculator?scenario=' + encodeURIComponent(s.id)}>{t.open}</Link>
              <a className={styles.tiny} href={'/api/scenarios/' + encodeURIComponent(s.id) + '/export'}>{t.download}</a>
              <button type="button" disabled={Boolean(busy)} className={styles.tiny} onClick={() => {setEditing(s.id);setName(s.title);}}>{t.rename}</button>
              <button type="button" disabled={Boolean(busy) || !s.latest} className={styles.tiny} onClick={() => change(s,'duplicate')}>{t.duplicate}</button>
              <button type="button" disabled={Boolean(busy)} className={styles.tiny + ' ' + styles.danger} onClick={() => change(s,'delete')}>{t.remove}</button>
            </div>
            {editing === s.id && <form className={styles.form + ' ' + styles.inline} onSubmit={(e:FormEvent) => {e.preventDefault(); if(name.trim()) void change(s,'rename');}}>
              <div><label htmlFor={'rename-' + s.id}>{t.rename}</label><input id={'rename-' + s.id} required maxLength={80} value={name} onChange={e => setName(e.target.value)} /></div>
              <div className={styles.row}><button className="button" type="submit" disabled={Boolean(busy) || !name.trim()}>{t.save}</button><button className={styles.tiny} type="button" onClick={() => setEditing(null)}>{t.cancel}</button></div>
            </form>}
          </article>)}
        </div>
      </>}
  </main>;
}
