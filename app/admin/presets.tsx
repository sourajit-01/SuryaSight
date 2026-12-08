'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AccountNav } from '../auth/account-nav';
import { accountApi } from '../auth/account-api';
import { copy, type Locale } from '../auth/copy';
import styles from '../auth/account.module.css';

type Preset = {
  id: string;
  label: string;
  import_rate: number;
  export_rate: number;
  source_url: string | null;
  applicability: string;
  effective_date: string;
  region: string;
  version: string | number;
  status: 'published' | 'draft';
  is_demo: boolean;
};
type Draft = {label: string; import_rate: string; export_rate: string; source_url: string; applicability: string; effective_date: string; region: string; is_demo: boolean};
const initial: Draft = {label:'',import_rate:'6',export_rate:'2.50',source_url:'',applicability:'',effective_date:'',region:'Odisha',is_demo:true};

export function PresetAdmin({locale}: {locale: Locale}) {
  const t = copy(locale);
  const [presets,setPresets] = useState<Preset[] | null>(null);
  const [draft,setDraft] = useState<Draft>(initial);
  const [edit,setEdit] = useState<string | null>(null);
  const [preview,setPreview] = useState(false);
  const [loadError,setLoadError] = useState('');
  const [error,setError] = useState('');
  const [status,setStatus] = useState('');
  const [busy,setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    accountApi<{presets: Preset[]}>('/api/tariff-presets?scope=admin',{ signal:controller.signal })
      .then(data => setPresets(data.presets))
      .catch(e => { if (!controller.signal.aborted) setLoadError(e instanceof Error ? e.message : t.error); });
    return () => controller.abort();
  }, [t.error]);

  function field<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(d => ({...d,[key]:value}));
    setPreview(false);
  }

  function editDraft(p:Preset) {
    setDraft({label:p.label,import_rate:String(p.import_rate),export_rate:String(p.export_rate),source_url:p.source_url ?? '',applicability:p.applicability,effective_date:p.effective_date,region:p.region,is_demo:p.is_demo});
    setEdit(p.id);
    setPreview(false);
    setStatus('');
    setError('');
  }

  function clear() {
    setDraft(initial);setEdit(null);setPreview(false);
  }

  function clean() {
    if (!draft.label.trim() || !draft.region.trim() || !draft.applicability.trim() || !draft.effective_date || !draft.import_rate.trim() || !draft.export_rate.trim()) {
      throw new Error('Label, region, applicability, effective date, and both rates are required.');
    }
    const ir = Number(draft.import_rate), er = Number(draft.export_rate);
    if (!Number.isFinite(ir) || !Number.isFinite(er) || ir < 0 || er < 0 || ir > 100 || er > 100) throw new Error('Rates must be between ₹0 and ₹100 per kWh.');
    const url = draft.source_url.trim();
    if (!draft.is_demo && !url) throw new Error('Add a public source URL before saving a non-demo preset.');
    if (url) {
      try { const parsed = new URL(url); if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error(); }
      catch { throw new Error('Enter a public HTTPS source URL without credentials.'); }
    }
    return {...draft,label:draft.label.trim(),region:draft.region.trim(),applicability:draft.applicability.trim(),import_rate:ir,export_rate:er,...(url ? {source_url:url} : {source_url:null})};
  }

  async function save(event:FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');setStatus('');
    try {
      const body = clean();
      setBusy(true);
      const {preset} = await accountApi<{preset:Preset}>('/api/tariff-presets', {
        method:edit ? 'PATCH' : 'POST', body:edit ? {...body,id:edit} : body,
      });
      setPresets(old => [preset,...(old ?? []).filter(p=>p.id !== preset.id)]);
      editDraft(preset);
      setStatus('Draft saved.');
    } catch(e) {setError(e instanceof Error ? e.message : t.error);}
    finally {setBusy(false);}
  }

  async function publish() {
    if (!edit || !preview || busy) return;
    if (!window.confirm('Publish this version? It becomes visible to households and cannot be edited in place.')) return;
    setError('');setStatus('');
    try {
      setBusy(true);
      const body = clean();
      const {preset} = await accountApi<{preset:Preset}>('/api/tariff-presets', {
        method:'PATCH', body:{...body,id:edit,status:'published'},
      });
      setPresets(old => [preset,...(old ?? []).filter(p=>p.id !== preset.id)]);
      clear();setStatus('Preset published.');
    } catch(e) {setError(e instanceof Error ? e.message : t.error);}
    finally {setBusy(false);}
  }

  function showPreview() {
    setError('');
    try {clean();setPreview(true);} catch(e) {setError(e instanceof Error ? e.message : t.error);}
  }

  return <main className={styles.page}>
    <AccountNav active="admin" locale={locale} admin />
    <div className={styles.divider} />
    <p className="eyebrow">Authorized administrators</p>
    <h1 className={styles.heading}>Tariff presets</h1>
    <p className={styles.subhead}>Manage published rates only. Household scenarios are not available here. Presets are illustrative by default; a source link alone does not mean a rate is official or applies to every household.</p>
    <div className={styles.group}>
      <section className={styles.card} aria-labelledby="preset-editor">
        <h2 id="preset-editor">{edit ? 'Edit draft' : 'Create a draft'}</h2>
        <form className={styles.form + ' ' + styles.inline} onSubmit={save}>
          <div className={styles.gridForm}>
            <div className={styles.full}><label htmlFor="preset-label">Public label</label><input required maxLength={100} id="preset-label" value={draft.label} onChange={e=>field('label',e.target.value)} /></div>
            <div><label htmlFor="preset-region">Region</label><input required maxLength={100} id="preset-region" value={draft.region} onChange={e=>field('region',e.target.value)} /></div>
            <div><label htmlFor="preset-effective">Effective date</label><input required type="date" id="preset-effective" value={draft.effective_date} onChange={e=>field('effective_date',e.target.value)} /></div>
            <div><label htmlFor="preset-import">Import rate (₹/kWh)</label><input required type="number" min="0" max="100" step="0.000001" id="preset-import" value={draft.import_rate} onChange={e=>field('import_rate',e.target.value)} /></div>
            <div><label htmlFor="preset-export">Export credit (₹/kWh)</label><input required type="number" min="0" max="100" step="0.000001" id="preset-export" value={draft.export_rate} onChange={e=>field('export_rate',e.target.value)} /></div>
            <div className={styles.full}><label htmlFor="preset-applies">Applicability</label><input required maxLength={500} id="preset-applies" value={draft.applicability} onChange={e=>field('applicability',e.target.value)} /></div>
            <div className={styles.full}><label htmlFor="preset-source">Public source URL</label><input required={!draft.is_demo} type="url" maxLength={500} id="preset-source" value={draft.source_url} onChange={e=>field('source_url',e.target.value)} /></div>
          </div>
          <label className={styles.filterLabel}><input type="checkbox" checked={draft.is_demo} onChange={e=>field('is_demo',e.target.checked)} />Illustrative demo rate</label>
          <div className={styles.actions}>
            <button className={styles.tiny} type="submit" disabled={busy}>{busy ? t.working : 'Save draft'}</button>
            <button className={styles.tiny} type="button" disabled={busy} onClick={showPreview}>Preview</button>
            {edit && <button className={styles.tiny} type="button" disabled={busy} onClick={clear}>New draft</button>}
          </div>
        </form>
        {error && <p role="alert" className={styles.error + ' ' + styles.inline}>{error}</p>}
        {status && <p role="status" className={styles.success + ' ' + styles.inline}>{status}</p>}
        {preview && <div className={styles.note + ' ' + styles.inline} role="status">
          <strong>{draft.label}</strong> · {draft.is_demo ? 'Illustrative' : 'Source provided'}<br />
          {draft.region}, effective {draft.effective_date}<br />
          ₹{draft.import_rate}/kWh import · ₹{draft.export_rate}/kWh export<br />{draft.applicability}
          <div className={styles.inline}>{edit ? <button className={styles.tiny} type="button" disabled={busy} onClick={publish}>Publish this version</button> : 'Save the draft before publishing.'}</div>
        </div>}
      </section>
      <section className={styles.stack} aria-labelledby="preset-list">
        <h2 id="preset-list">Available versions</h2>
        {loadError && <p className={styles.error} role="alert">{loadError}</p>}
        {presets === null && !loadError && <p className={styles.note} role="status">{t.loading}</p>}
        {presets?.length === 0 && <p className={styles.note}>No presets yet. Create a draft to begin.</p>}
        {presets?.map(p => <article className={styles.card} key={p.id}>
          <div className={styles.spread}><h3>{p.label}</h3><span className={styles.badge}>{p.status}</span></div>
          <p>₹{p.import_rate}/kWh import · ₹{p.export_rate}/kWh export</p>
          <small>{p.region} · {p.effective_date} · {p.is_demo ? 'Illustrative' : 'Source provided'} · v{p.version}</small>
          {p.status === 'draft' && <div className={styles.actions}><button className={styles.tiny} type="button" disabled={busy} onClick={()=>editDraft(p)}>Edit draft</button></div>}
          {p.status === 'published' && <div className={styles.actions}><button className={styles.tiny} type="button" disabled={busy} onClick={()=>{editDraft(p);setEdit(null);}}>Copy to new draft</button></div>}
        </article>)}
      </section>
    </div>
  </main>;
}
