'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, Download, HardDrive, MapPin, Pencil, Plus, Search, Sun, Trash2 } from 'lucide-react';
import { deleteLocalScenario, listLocalScenarios, LOCAL_SCENARIOS_KEY, saveLocalScenario, type LocalScenario } from '../../lib/planner-insights';
import { reportCsv } from '../../lib/solar-report';
import { findDeviceScenarios, reportFilename, type DeviceSort } from '../../lib/device-scenarios';
import type { Locale } from '../auth/copy';
import styles from './saved.module.css';

const strings = {
  en: {
    tag:'Your solar workbench', heading:'Saved comparisons', summary:'Pick up where you left off, or export a comparison to share.',
    noAccount:'Saved on this device', local:'These saves stay in this browser. No sign-in or syncing. Clearing site data removes them, so download a CSV for your records.',
    new:'New comparison', sample:'Try a sample', loading:'Loading saved comparisons…', search:'Search comparisons', placeholder:'Name, district or capacity', sort:'Sort by',
    recent:'Last updated', name:'Name', benefit:'Annual bill benefit', localCount:'saved on this device', noSaved:'No comparisons saved yet',
    noSavedBody:'Run a comparison and choose “Save on this device.” It will appear here automatically.',
    noMatch:'No matches', noMatchBody:'Try a shorter search or clear it to show all your saved comparisons.', clear:'Clear search',
    open:'Reopen', csv:'Download CSV', rename:'Rename', remove:'Delete', close:'Cancel', save:'Save', renamed:'Name updated.',
    removed:'Comparison deleted.', exported:'CSV download started.', cannotSave:'Could not update browser storage. Check your browser settings and try again.',
    title:'Comparison name', synthetic:'Illustrative estimate', deleteHeading:'Delete this comparison?',
    deleteBody:'This will remove the comparison from this browser. Any CSVs you downloaded are unchanged.',
  },
  or: {
    tag:'ଆପଣଙ୍କ ସୌର କାର୍ଯ୍ୟସ୍ଥଳ', heading:'ସଂରକ୍ଷିତ ତୁଳନା', summary:'ପୂର୍ବ ତୁଳନା ଖୋଲନ୍ତୁ କିମ୍ବା ସେୟାର କରିବାକୁ ଡାଉନଲୋଡ୍ କରନ୍ତୁ।',
    noAccount:'ଏହି ଡିଭାଇସ୍‌ରେ ସଂରକ୍ଷିତ', local:'ତୁଳନାଗୁଡ଼ିକ ଏହି ବ୍ରାଉଜରରେ ରହେ। ସାଇନ୍ ଇନ୍ କିମ୍ବା ସିଙ୍କ୍ ନାହିଁ। ସାଇଟ୍ ତଥ୍ୟ ହଟାଇଲେ ଏଗୁଡ଼ିକ ହଟିବ, ତେଣୁ CSV ଡାଉନଲୋଡ୍ କରି ରଖନ୍ତୁ।',
    new:'ନୂଆ ତୁଳନା', sample:'ଏକ ନମୁନା ଦେଖନ୍ତୁ', loading:'ତୁଳନା ଲୋଡ୍ ହେଉଛି…', search:'ତୁଳନା ଖୋଜନ୍ତୁ', placeholder:'ନାମ, ଜିଲ୍ଲା କିମ୍ବା କ୍ଷମତା', sort:'ସଜାନ୍ତୁ',
    recent:'ଶେଷ ପରିବର୍ତ୍ତନ', name:'ନାମ', benefit:'ବାର୍ଷିକ ବିଲ୍ ସଞ୍ଚୟ', localCount:'ଏହି ଡିଭାଇସ୍‌ରେ ସଂରକ୍ଷିତ', noSaved:'କୌଣସି ତୁଳନା ସଂରକ୍ଷିତ ନାହିଁ',
    noSavedBody:'ଏକ ତୁଳନା କରି ଏହି ଡିଭାଇସ୍‌ରେ ସଂରକ୍ଷଣ କରନ୍ତୁ। ତାହା ଏଠାରେ ଦେଖାଯିବ।',
    noMatch:'କୌଣସି ମେଳ ନାହିଁ', noMatchBody:'ଛୋଟ ଶବ୍ଦ ଲେଖନ୍ତୁ କିମ୍ବା ସମସ୍ତ ତୁଳନା ଦେଖିବାକୁ ସନ୍ଧାନ ହଟାନ୍ତୁ।', clear:'ସନ୍ଧାନ ହଟାନ୍ତୁ',
    open:'ପୁଣି ଖୋଲନ୍ତୁ', csv:'CSV ଡାଉନଲୋଡ୍', rename:'ନାମ ବଦଳାନ୍ତୁ', remove:'ହଟାନ୍ତୁ', close:'ବାତିଲ', save:'ସଂରକ୍ଷଣ କରନ୍ତୁ', renamed:'ନାମ ବଦଳିଛି।',
    removed:'ତୁଳନା ହଟାଯାଇଛି।', exported:'CSV ଡାଉନଲୋଡ୍ ଆରମ୍ଭ ହେଲା।', cannotSave:'ବ୍ରାଉଜର ତଥ୍ୟ ବଦଳାଇ ହେଲା ନାହିଁ। ସେଟିଂସ୍ ଯାଞ୍ଚ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    title:'ତୁଳନାର ନାମ', synthetic:'ଉଦାହରଣ ଆକଳନ', deleteHeading:'ଏହି ତୁଳନା ହଟାଇବେ କି?',
    deleteBody:'ତୁଳନା କେବଳ ଏହି ବ୍ରାଉଜରରୁ ହଟିବ। ପୂର୍ବରୁ ଡାଉନଲୋଡ୍ CSV ବଦଳିବ ନାହିଁ।',
  },
};
const money = new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:0});
const when = new Intl.DateTimeFormat('en-IN', {day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});

export function DeviceLibrary({ locale }: { locale: Locale }) {
  const t = strings[locale];
  const [scenarios, setScenarios] = useState<LocalScenario[] | null>(null);
  const [query,setQuery] = useState('');
  const [sort,setSort] = useState<DeviceSort>('recent');
  const [editing,setEditing] = useState<string | null>(null);
  const [title,setTitle] = useState('');
  const [deleting,setDeleting] = useState<LocalScenario | null>(null);
  const [status,setStatus] = useState('');
  const [error,setError] = useState('');
  const startButton = useRef<HTMLAnchorElement>(null);
  const restoreAfterDialog = useRef<HTMLButtonElement | null>(null);
  const confirmation = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const renameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (!active) return;
      try {
        window.localStorage.getItem(LOCAL_SCENARIOS_KEY);
        setScenarios(listLocalScenarios());
      } catch {
        setError(t.cannotSave);
        setScenarios([]);
      }
    };
    queueMicrotask(refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {active=false;window.removeEventListener('storage',refresh);window.removeEventListener('pageshow',refresh);};
  },[t.cannotSave]);
  useEffect(() => {
    if(deleting && confirmation.current && !confirmation.current.open) {
      confirmation.current.showModal();
      cancel.current?.focus();
    }
  },[deleting]);
  useEffect(() => {if(editing) renameInput.current?.focus();},[editing]);

  const filtered = useMemo(() => findDeviceScenarios(scenarios ?? [],query,sort),[scenarios,query,sort]);

  function rename(event: FormEvent, s: LocalScenario) {
    event.preventDefault();
    if (!title.trim()) return;
    setError('');setStatus('');
    try {
      saveLocalScenario({id:s.id,title:title.trim(),input:s.input,result:s.result});
      setScenarios(listLocalScenarios());
      setEditing(null);
      setStatus(t.renamed);
    } catch {setError(t.cannotSave);}
  }

  function closeDialog(deleted = false) {
    confirmation.current?.close();
    setDeleting(null);
    requestAnimationFrame(() => deleted ? startButton.current?.focus() : restoreAfterDialog.current?.focus());
  }

  function remove() {
    if(!deleting) return;
    setError('');setStatus('');
    try {
      deleteLocalScenario(deleting.id);
      setScenarios(listLocalScenarios());
      if(editing === deleting.id)setEditing(null);
      closeDialog(true);setStatus(t.removed);
    } catch { closeDialog();setError(t.cannotSave); }
  }

  function download(s: LocalScenario) {
    setError('');setStatus('');
    try {
      const blob = new Blob(['\ufeff',reportCsv(s.result)], {type:'text/csv;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href=url;anchor.download=reportFilename(s.title);document.body.append(anchor);anchor.click();anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(t.exported);
    } catch {
      setError(locale === 'or' ? 'CSV ଡାଉନଲୋଡ୍ ହୋଇପାରିଲା ନାହିଁ।' : 'Could not create a download. Try opening the comparison and exporting there.');
    }
  }

  return <main className={'container '+styles.page} >
    <section className={styles.header} aria-labelledby="saved-title">
      <div>
        <p className="eyebrow"><Sun size={15} aria-hidden="true"/>{t.tag}</p>
        <h1 id="saved-title">{t.heading}</h1><p>{t.summary}</p>
        <Link ref={startButton} href="/calculator" className={'button '+styles.start}><Plus size={17} aria-hidden="true"/>{t.new}</Link>
      </div>
      <aside className={styles.local}>
        <HardDrive size={22} aria-hidden="true"/>
        <div><p className={styles.localTitle}>{t.noAccount}</p><p>{t.local}</p></div>
      </aside>
    </section>
    {(status || error) && <p className={error ? styles.error : styles.status} role={error ? 'alert' : 'status'}>{error || status}</p>}
    {scenarios === null ? <p role="status" className={styles.notice}>{t.loading}</p> :
      scenarios.length === 0 ? <section className={styles.empty} aria-labelledby="saved-empty">
        <span className={styles.emptyIcon}><Sun size={24} aria-hidden="true"/></span>
        <h2 id="saved-empty">{t.noSaved}</h2><p>{t.noSavedBody}</p>
        <Link href="/calculator?sample=1" className="button secondary">{t.sample}<ArrowRight size={16} aria-hidden="true"/></Link>
      </section> : <>
        <div className={styles.tools}>
          <div><label htmlFor="device-search">{t.search}</label><div className={styles.search}><Search size={16} aria-hidden="true"/><input id="device-search" type="search" placeholder={t.placeholder} value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
          <div><label htmlFor="device-sort">{t.sort}</label><select id="device-sort" value={sort} onChange={e=>setSort(e.target.value as DeviceSort)}>
            <option value="recent">{t.recent}</option><option value="name">{t.name}</option><option value="benefit">{t.benefit}</option>
          </select></div>
          <p className={styles.count} role="status">{filtered.length}{filtered.length !== scenarios.length ? ' / '+scenarios.length : ''} {t.localCount}</p>
        </div>
        {filtered.length === 0 ? <section className={styles.empty} aria-labelledby="no-matches">
          <h2 id="no-matches">{t.noMatch}</h2><p>{t.noMatchBody}</p><button className="button secondary" onClick={()=>setQuery('')} type="button">{t.clear}</button>
        </section> : <ul className={styles.list} aria-label={t.heading}>
          {filtered.map(s=><li className={styles.card} key={s.id}>
            <div className={styles.cardTop}>
              <span className={styles.badge}>{t.synthetic}</span>
              <time dateTime={s.updatedAt}>{when.format(new Date(s.updatedAt))}</time>
            </div>
            <h2>{s.title}</h2>
            <p className={styles.location}><MapPin size={15} aria-hidden="true"/>{s.input.location || 'Odisha'}</p>
            <dl className={styles.options}>
              {s.result.options.map((o,i)=><div key={i}><dt>{o.system.sizeKw} kW · {t.benefit}</dt><dd>{money.format(o.annual.billBenefit)}</dd></div>)}
            </dl>
            <div className={styles.cardActions}>
              <Link href={'/calculator?local='+encodeURIComponent(s.id)} className={'button '+styles.reopen}>{t.open}<ArrowRight size={16} aria-hidden="true"/></Link>
              <button type="button" className={styles.soft} onClick={()=>download(s)}><Download size={16} aria-hidden="true"/>{t.csv}</button>
              <button type="button" className={styles.soft} onClick={()=>{setEditing(s.id);setTitle(s.title);setError('');}}><Pencil size={15} aria-hidden="true"/>{t.rename}</button>
              <button type="button" className={styles.danger} onClick={event=>{restoreAfterDialog.current=event.currentTarget;setDeleting(s);}}><Trash2 size={15} aria-hidden="true"/>{t.remove}</button>
            </div>
            {editing === s.id && <form className={styles.rename} onSubmit={event=>rename(event,s)}>
              <label htmlFor={'title-'+s.id}>{t.title}</label>
              <input id={'title-'+s.id} ref={renameInput} required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/>
              <div className={styles.cardActions}><button type="submit" className="button" disabled={!title.trim()}>{t.save}</button><button type="button" className={styles.soft} onClick={()=>setEditing(null)}>{t.close}</button></div>
            </form>}
          </li>)}
        </ul>}
      </>}
    <dialog ref={confirmation} className={styles.dialog} aria-labelledby="delete-heading" aria-describedby="delete-desc" onCancel={event=>{event.preventDefault();closeDialog();}}>
      <div className={styles.dialogBody}>
        <h2 id="delete-heading">{t.deleteHeading}</h2>
        <p className={styles.deletingName}>{deleting?.title}</p>
        <p id="delete-desc">{t.deleteBody}</p>
        <div className={styles.dialogActions}><button ref={cancel} type="button" className={styles.soft} onClick={()=>closeDialog()}>{t.close}</button><button type="button" className={styles.confirm} onClick={remove}>{t.remove}</button></div>
      </div>
    </dialog>
  </main>;
}
