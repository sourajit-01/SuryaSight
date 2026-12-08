"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { districts, ENGINE_VERSION, estimateSchema, MONTHS, sampleInput, TARIFF_PRESET_VERSION, type SolarEstimate, type SolarInput } from "../../lib/solar";
import { reportCsv } from "../../lib/solar-report";
import { budgetSensitivity, cashflowProjection, getLocalScenario, PLANNING_YEARS, saveLocalScenario, type LocalScenario } from "../../lib/planner-insights";
import s from "./calculator.module.css";

const DRAFT="suryasight:draft";
const number=(n:number)=>new Intl.NumberFormat("en-IN",{maximumFractionDigits:1}).format(n);
const money=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
const local=(value:unknown) => {try {sessionStorage.setItem(DRAFT,JSON.stringify(value))}catch{}};
const clean=()=>{try {sessionStorage.removeItem(DRAFT)}catch{}};

const headings=[
 ["Your home","ଆପଣଙ୍କ ଘର"],
 ["Systems and costs","ସୋଲାର କ୍ଷମତା ଓ ଖର୍ଚ୍ଚ"],
 ["Rates and usage","ବିଦ୍ୟୁତ ଦର ଓ ବ୍ୟବହାର"],
];
type Preset = {version:string;label:string;region:string|null;import_rate:number;export_rate:number;is_demo:boolean;effective_date:string;applicability:string};
type Saved = {id:string;title:string;latest:{output:SolarEstimate;input:SolarInput;engine_version:string;tariff_preset_version:string;created_at:string}};

function Numeric({label,unit,value,onChange,max,min=0,step="any",error}: {label:string;unit:string;value:number;onChange:(v:number)=>void;max:number;min?:number;step?:number|string;error?:string}) {
  const issueId=useId();
  return <label className={s.field}><span>{label}</span><span className={s.numberField}>
    <input type="number" inputMode="decimal" min={min} max={max} step={step} aria-invalid={!!error} aria-describedby={error?issueId:undefined}
      value={Number.isFinite(value)?value:""} onChange={e=>onChange(e.currentTarget.valueAsNumber)} />
    <span>{unit}</span></span>{error&&<small id={issueId} className={s.error}>{error}</small>}</label>;
}
function MonthlyTable({option, index}: { option:SolarEstimate["options"][number];index:number }) {
  return <div className={s.tableScroll} tabIndex={0} role="region" aria-label={`Monthly values for option ${index+1}`}>
    <table className={s.table}><caption>Option {index+1} · {number(option.system.sizeKw)} kW monthly breakdown</caption>
    <thead><tr>{["Month","Home demand (kWh)","Generation (kWh)","Used at home (kWh)","Grid export (kWh)","Grid import (kWh)","Avoided purchases (₹)","Export credit (₹)","Bill benefit (₹)"].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead>
    <tbody>{option.monthly.map(m=><tr key={m.month}><th scope="row">{m.month}</th>{[m.consumption,m.generation,m.homeUse,m.gridExports,m.gridImports,m.avoidedPurchases,m.exportCredit,m.billBenefit].map((v,i)=><td key={i}>{number(v)}</td>)}</tr>)}</tbody></table></div>;
}

type Translate = (en:string,od:string)=>string;
function Cashflow({result,tr}: {result:SolarEstimate;tr:Translate}) {
  const [customBudget,setCustomBudget]=useState<number|null>(null);
  const options = [0,1].map(i=>({upfrontCost:result.options[i].system.upfrontCost,netAnnualBenefit:result.options[i].annual.netBenefit})) as [
    {upfrontCost:number;netAnnualBenefit:number},{upfrontCost:number;netAnnualBenefit:number},
  ];
  const defaultBudget=Math.max(...options.map(x=>x.upfrontCost));
  const budget=customBudget??defaultBudget;
  const budgetValid=Number.isFinite(budget)&&budget>=0&&budget<=100000000;
  const projection=cashflowProjection(options);
  const finalYear=projection[PLANNING_YEARS];
  const budgetCases=budgetValid?budgetSensitivity(options,budget):[];
  const captions=result.options.map((o,i)=>`Option ${i+1} · ${number(o.system.sizeKw)} kW`);
  const compact=(n:number)=>new Intl.NumberFormat("en-IN",{notation:"compact",maximumFractionDigits:1}).format(n);
  return <section className={`${s.panel} ${s.cashflow}`} id="payback-planner" aria-labelledby="payback-title">
    <span className={s.eyebrow}>{tr("PLAN THE INVESTMENT","ନିବେଶ ଯୋଜନା")}</span>
    <h3 id="payback-title">{tr("25-year payback planner","୨୫ ବର୍ଷର ନିବେଶ ଫେରସ୍ତ ଯୋଜନା")}</h3>
    <p>{tr("Start at the installation cost and add the same yearly net bill benefit, after maintenance. Where the line crosses ₹0 is the simple break-even point.","ସ୍ଥାପନ ଖର୍ଚ୍ଚରୁ ଆରମ୍ଭ କରି ରକ୍ଷଣାବେକ୍ଷଣ ବାଦ୍‌ରେ ପ୍ରତିବର୍ଷ ସମାନ ସଞ୍ଚୟ ଯୋଗ କରନ୍ତୁ। ₹୦ ହେଲେ ନିବେଶ ଫେରିବ।")}</p>
    <div className={s.cashSummary}>{[finalYear.optionA,finalYear.optionB].map((amount,i)=><div key={i}>
      <small>{captions[i]} · Year 25</small><strong>{money(amount)}</strong>
    </div>)}</div>
    <div className={s.chart} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart accessibilityLayer={false} data={projection} margin={{left:0,right:15,top:16,bottom:0}}>
          <CartesianGrid stroke="#dce5e0" vertical={false}/>
          <XAxis dataKey="year" type="number" domain={[0,PLANNING_YEARS]} ticks={[0,5,10,15,20,25]} tick={{fill:"#14213D",fontSize:10}} />
          <YAxis tickFormatter={(v:number)=>`₹${compact(v)}`} width={61} tick={{fill:"#14213D",fontSize:10}}/>
          <ReferenceLine y={0} stroke="#536157" strokeDasharray="3 3"/>
          <Tooltip labelFormatter={v=>`Year ${v}`} formatter={v=>money(Number(v))}/>
          <Legend wrapperStyle={{fontSize:12}}/>
          <Line dataKey="optionA" name={captions[0]} stroke="#087F72" strokeWidth={3} dot={false} isAnimationActive={false} type="linear"/>
          <Line dataKey="optionB" name={captions[1]} stroke="#485fb5" strokeWidth={3} strokeDasharray="6 3" dot={false} isAnimationActive={false} type="linear"/>
        </LineChart>
      </ResponsiveContainer>
    </div>
    <details className={s.details}><summary>{tr("View year-by-year cash flow","ବର୍ଷ ଅନୁସାରେ ନଗଦ ପ୍ରବାହ ଦେଖନ୍ତୁ")}</summary>
      <div className={s.tableScroll} tabIndex={0} role="region" aria-label="Year-by-year cash flow">
        <table className={s.table}><caption>Cumulative undiscounted net cash flow (INR)</caption>
          <thead><tr><th scope="col">Year</th>{captions.map(c=><th scope="col" key={c}>{c}</th>)}</tr></thead>
          <tbody>{projection.map(row=><tr key={row.year}><th scope="row">{row.year}</th><td>{money(row.optionA)}</td><td>{money(row.optionB)}</td></tr>)}</tbody>
        </table>
      </div>
    </details>
    <div className={s.budget}>
      <h4>{tr("What if installation costs rise?","ସ୍ଥାପନ ଖର୍ଚ୍ଚ ବଢ଼ିଲେ କ’ଣ ହେବ?")}</h4>
      <Numeric label={tr("Your installation budget","ଆପଣଙ୍କ ସ୍ଥାପନ ବଜେଟ୍")} unit="₹" value={budget}
        max={100000000} onChange={setCustomBudget} error={budgetValid?undefined:"Enter a non-negative budget up to ₹10 crore."}/>
      <p>Compare each system’s budget fit and simple payback if the installer quote is 10% or 20% higher.</p>
      {budgetValid&&<div className={s.tableScroll} tabIndex={0} role="region" aria-label="Installation budget sensitivity">
        <table className={s.table}><caption>Upfront cost, budget margin and payback by quote</caption>
          <thead><tr><th scope="col">Quote</th>{captions.map(c=><th scope="col" key={c}>{c}</th>)}</tr></thead>
          <tbody>{budgetCases.map(row=><tr key={row.overrun}><th scope="row">{row.overrun===0?"As entered":`+${number(row.overrun*100)}%`}</th>
            {row.options.map((o,i)=><td key={i}><strong>{money(o.installCost)}</strong><small className={o.remainingBudget>=0?s.within:s.over}>{o.remainingBudget===0?"At budget":`${money(Math.abs(o.remainingBudget))} ${o.remainingBudget>0?"under":"over"} budget`}</small><small>{o.paybackYears===null?"No payback":`${number(o.paybackYears)} years`}</small></td>)}</tr>)}</tbody>
        </table>
      </div>}
    </div>
    <p className={s.muted}>Illustrative, undiscounted projection. Assumes constant output, retail and export rates, and yearly maintenance. Excludes financing, inflation, panel degradation, equipment replacement and incentives; not a guaranteed return.</p>
  </section>;
}

function Details({result, children,tr}: {result:SolarEstimate;children:ReactNode;tr:Translate}) {
  const [option,setOption]=useState<0|1>(1);
  const [mode,setMode]=useState<"energy"|"money">("energy");
  const current=result.options[option];
  const [a,b]=result.options;
  const larger=b.system.sizeKw>=a.system.sizeKw?b:a;
  const smaller=larger===a?b:a;
  const delta = larger.system.upfrontCost - smaller.system.upfrontCost;
  const deltaEnergy = larger.annual.generation - smaller.annual.generation;
  const deltaExports = larger.annual.gridExports - smaller.annual.gridExports;
  const data=current.monthly;
  return <>
    <div className={s.optionGrid}>{result.options.map((o,i)=><article className={s.option} key={i}>
      <span className={s.eyebrow}>{tr("Option","ବିକଳ୍ପ")} {i+1}</span>
      <h3>{number(o.system.sizeKw)} <small>kW</small></h3>
      <p className={s.benefit}>{money(o.annual.billBenefit)}</p><p className={s.muted}>{tr("Annual bill benefit · before maintenance","ବାର୍ଷିକ ବିଲ୍ ସଞ୍ଚୟ · ରକ୍ଷଣାବେକ୍ଷଣ ପୂର୍ବରୁ")}</p>
      <dl>
        <div><dt>{tr("Upfront cost","ପ୍ରାରମ୍ଭିକ ଖର୍ଚ୍ଚ")}</dt><dd>{money(o.system.upfrontCost)}</dd></div>
        <div><dt>{tr("Simple payback","ନିବେଶ ଫେରସ୍ତ ସମୟ")}</dt><dd>{o.paybackYears===null?"No payback under these assumptions":`${number(o.paybackYears)} years`}</dd></div>
        <div><dt>{tr("Annual maintenance","ବାର୍ଷିକ ରକ୍ଷଣାବେକ୍ଷଣ")}</dt><dd>{money(o.annual.maintenance)}</dd></div>
        <div><dt>{tr("Net annual benefit","ବାର୍ଷିକ ନିଟ୍ ଲାଭ")}</dt><dd>{money(o.annual.netBenefit)}</dd></div>
      </dl>
    </article>)}</div>
    <div className={s.trade}>
      <strong>{tr("What changes with capacity?","ସୋଲାର କ୍ଷମତା ସହ କ’ଣ ବଦଳେ?")}</strong>
      <p>{larger.system.sizeKw===smaller.system.sizeKw ? "These sizes are identical. Compare costs and maintenance, or edit a size to see the effect of extra capacity." :
      `The ${number(larger.system.sizeKw)} kW system ${delta===0?"has the same upfront cost":`costs ${money(Math.abs(delta))} ${delta>0?"more":"less"} upfront`} and adds ${number(deltaEnergy)} kWh/year, of which ${number(deltaExports)} kWh goes to the grid.`}</p>
      <p>Compare net benefit and payback against your budget; a larger system is not automatically the better fit.</p>
    </div>
    <section className={s.panel}>
      <h3>{tr("Annual energy & bill details","ବାର୍ଷିକ ବିଦ୍ୟୁତ ଓ ବିଲ୍ ବିବରଣୀ")}</h3>
      <div className={s.tableScroll} tabIndex={0} role="region" aria-label="Annual comparison">
      <table className={s.table}>
        <thead><tr><th scope="col">Metric</th><th scope="col">1 · {number(a.system.sizeKw)} kW</th><th scope="col">2 · {number(b.system.sizeKw)} kW</th></tr></thead>
        <tbody>{([["Generation","generation"],["Used at home","homeUse"],["Grid exports","gridExports"],["Grid imports","gridImports"]] as const).map(([title,k])=><tr key={k}><th scope="row">{title} (kWh)</th><td>{number(a.annual[k])}</td><td>{number(b.annual[k])}</td></tr>)}
        {([["Avoided purchases","avoidedPurchases"],["Export credits","exportCredit"],["Bill benefit","billBenefit"],["Maintenance","maintenance"],["Net annual benefit","netBenefit"]] as const).map(([title,k])=><tr key={k}><th scope="row">{title}</th><td>{money(a.annual[k])}</td><td>{money(b.annual[k])}</td></tr>)}</tbody>
      </table></div>
    </section>
    <section className={s.panel}>
      <h3>{tr("Month by month","ମାସ ଅନୁସାରେ")}</h3>
      <div className={s.chartControls}>
        <label>Detailed system <select value={option} onChange={e=>setOption(e.target.value==="0"?0:1)}>{result.options.map((o,i)=><option key={i} value={i}>Option {i+1} · {number(o.system.sizeKw)} kW</option>)}</select></label>
        <div className={s.mix} role="group" aria-label="Chart mode"><button type="button" aria-pressed={mode==="energy"} onClick={()=>setMode("energy")}>{tr("Energy","ବିଦ୍ୟୁତ")}</button><button type="button" aria-pressed={mode==="money"} onClick={()=>setMode("money")}>{tr("Bill benefit","ବିଲ୍ ସଞ୍ଚୟ")}</button></div>
      </div>
      <p className={s.muted}>Monthly {mode==="energy"?"generation and its use (kWh)":"avoided purchases and export credits (₹)"}. See the table below for exact values.</p>
      <div className={s.chart} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart accessibilityLayer={false} data={data} margin={{left:-14,right:5,top:12,bottom:0}}>
            <CartesianGrid stroke="#e5e5dd" vertical={false}/>
            <XAxis dataKey="month" minTickGap={8} tick={{fill:"#14213D",fontSize:10}}/>
            <YAxis width={51} tick={{fill:"#14213D",fontSize:10}}/>
            <Tooltip formatter={(v)=>mode==="energy"?`${number(Number(v))} kWh`:money(Number(v))}/>
            <Legend wrapperStyle={{fontSize:12}}/>
            <Bar isAnimationActive={false} dataKey={mode==="energy"?"homeUse":"avoidedPurchases"} fill="#087F72" name={mode==="energy"?"Used at home":"Avoided purchases"} stackId="total"/>
            <Bar isAnimationActive={false} dataKey={mode==="energy"?"gridExports":"exportCredit"} fill="#485fb5" name={mode==="energy"?"Sent to grid":"Export credits"} stackId="total"/>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className={s.details}><summary>{tr("View the full monthly table","ସମ୍ପୂର୍ଣ୍ଣ ମାସିକ ତାଲିକା ଦେଖନ୍ତୁ")}</summary><MonthlyTable option={current} index={option}/></details>
    </section>
    <Cashflow result={result} tr={tr}/>
    <section className={s.panel}>
      <h3>{tr("Assumptions and sensitivity","ଅନୁମାନ ଏବଂ ଭିନ୍ନ ପରିସ୍ଥିତି")}</h3>
      <p><strong>{tr("Illustrative yield model","ଉଦାହରଣ ଉତ୍ପାଦନ ମଡେଲ୍")}</strong> · Model {result.engineVersion} · Tariff preset {result.tariffPresetVersion}</p>
      <p>Illustrative Jan–Dec profile: {result.yieldProfile.join(", ")} kWh/kW, ×{number(result.yieldScale)} yield factor. Does not vary by district.</p>
      <p>₹{number(result.input.importRate)}/kWh imports, ₹{number(result.input.exportRate)}/kWh credits, {number(result.input.selfConsumption*100)}% assumed self-consumption.</p>
      <div className={s.tableScroll} tabIndex={0} role="region" aria-label="Sensitivity estimates">
      <table className={s.table}><caption>Annual bill benefit with lower or higher solar output only</caption><thead><tr><th scope="col">Yield case</th><th scope="col">Option 1</th><th scope="col">Option 2</th></tr></thead>
      <tbody>{result.sensitivity.map(v=><tr key={v.label}><th scope="row">{v.label} · {number(v.multiplier*100)}%</th><td>{money(v.billBenefits[0])}</td><td>{money(v.billBenefits[1])}</td></tr>)}</tbody></table></div>
      <p className={s.muted}>These are named sensitivity cases, not confidence intervals. Daytime use cannot be inferred from monthly usage. Estimates exclude fixed charges, slabs, credit rollover, settlement and subsidy eligibility.</p>
      {children}
    </section>
  </>;
}

export default function Calculator({initialLanguage}: {initialLanguage: "en"|"or"}) {
  const params=useSearchParams();
  const demo=params.get("sample")==="1";
  const scenarioId=params.get("scenario");
  const localId=params.get("local");
  const [input,setInput]=useState<SolarInput>(sampleInput);
  const [monthly,setMonthly]=useState<number[]>(Array(12).fill(300));
  const [typical,setTypical]=useState(300);
  const [estimateResult,setResult]=useState<SolarEstimate>();
  const [saved,setSaved]=useState<Saved>();
  const [savedOnDevice,setSavedOnDevice]=useState<LocalScenario>();
  const [cloudEnabled,setCloudEnabled]=useState(false);
  const [status,setStatus]=useState("");
  const [formError,setError]=useState("");
  const [errors,setFieldErrors]=useState<Record<string,string>>({});
  const [step,setStep]=useState(0);
  const lang=initialLanguage;
  const [title,setTitle]=useState("");
  const [presets,setPresets]=useState<Preset[]>([]);
  const [presetVersion,setPresetVersion]=useState("");
  const selected=presetVersion?presets.find(p=>p.version===presetVersion):undefined;
  const [needsLogin,setNeedsLogin]=useState(false);
  const [busy,setBusy]=useState(false);
  const [stale,setStale]=useState(false);
  const [allowEdit,setAllowEdit]=useState(false);
  const [requested,setRequested]=useState(false);
  const [reportDate,setReportDate]=useState("");
  const abortRef=useRef<AbortController|null>(null);
  const resultRef=useRef<HTMLElement>(null);
  const formRef=useRef<HTMLFormElement>(null);
  const tr=(en:string,odia:string)=>lang==="en"?en:odia;

  function setForm(v:SolarInput) {
    setInput(v);
    if (v.usage.mode==="monthly") {
      setMonthly(v.usage.monthlyKwh);
      setTypical(v.usage.monthlyKwh.reduce((a,b)=>a+b,0)/12);
    } else {
      setTypical(v.usage.monthlyKwh);
      setMonthly(Array(12).fill(v.usage.monthlyKwh));
    }
  }

  useEffect(()=>{
    const ctrl=new AbortController();
    fetch("/api/tariff-presets",{signal:ctrl.signal}).then(r=>r.ok?r.json():null).then(data=>{
      if(!ctrl.signal.aborted){
        if(Array.isArray(data?.presets))setPresets(data.presets);
        setCloudEnabled(data?.configured===true);
      }
    }).catch(()=>{});
    return()=>ctrl.abort();
  },[]);

  useEffect(()=>{
    const ctrl=new AbortController();
    void (async()=>{
      setBusy(true);setError("");setStatus("");setStale(false);setRequested(false);setSaved(undefined);setSavedOnDevice(undefined);setResult(undefined);setAllowEdit(false);setNeedsLogin(false);setPresetVersion("");
      try {
        if(localId){
          // Read in the browser only; the local ID and snapshot never leave this device.
          await Promise.resolve();
          if(ctrl.signal.aborted)return;
          const v=getLocalScenario(localId);
          if(!v)throw new Error("This comparison isn’t saved on this device anymore.");
          setSavedOnDevice(v);setTitle(v.title);setForm(v.input);setResult(v.result);
          if(v.result.tariffPresetVersion!==TARIFF_PRESET_VERSION&&v.result.tariffPresetVersion!=="custom-rates")setPresetVersion(v.result.tariffPresetVersion);
          setReportDate(v.updatedAt.slice(0,10));setRequested(true);
          return;
        }
        if(scenarioId){
          const r=await fetch(`/api/scenarios/${encodeURIComponent(scenarioId)}`,{signal:ctrl.signal,cache:"no-store"});
          if(r.status===401){setNeedsLogin(true);throw new Error("Sign in to open this saved scenario.")}
          const d=await r.json();
          if(!r.ok||!d.scenario?.latest?.output)throw new Error(d.error??"This scenario is unavailable.");
          const v=d.scenario as Saved;
          if(ctrl.signal.aborted)return;
          setSaved(v);setResult(v.latest.output);setForm(v.latest.input);
          if(v.latest.tariff_preset_version!==TARIFF_PRESET_VERSION&&v.latest.tariff_preset_version!=="custom-rates")setPresetVersion(v.latest.tariff_preset_version);
          setTitle(v.title);setReportDate(v.latest.created_at.slice(0,10));setRequested(true);
          return;
        }
        let draft;
        try {draft=JSON.parse(sessionStorage.getItem(DRAFT)??"null")}catch{}
        const restored=draft&&estimateSchema.safeParse(draft.input);
        const value = demo?sampleInput:restored?.success?restored.data:undefined;
        if(!value)return;
        const preservedTitle=demo?"":typeof draft?.title==="string"?draft.title:"";
        setForm(value);setTitle(preservedTitle);
        const restoredPreset=!demo&&typeof draft?.tariffPresetVersion==="string"?draft.tariffPresetVersion:"";
        setPresetVersion(restoredPreset);
        const r=await fetch("/api/estimate",{method:"POST",body:JSON.stringify(value),headers:{"Content-Type":"application/json"},signal:ctrl.signal});
        const d=await r.json();
        if(!r.ok)throw new Error(d.error??"An estimate could not be loaded.");
        if(ctrl.signal.aborted)return;
        if(!demo) clean();
        setResult(restoredPreset?{...d,tariffPresetVersion:restoredPreset}:d);setRequested(true);setReportDate(new Date().toISOString().slice(0,10));
      }catch(e){
        if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:"An estimate could not be loaded.");
      }finally{if(!ctrl.signal.aborted)setBusy(false)}
    })();
    return()=>{ctrl.abort();abortRef.current?.abort()};
  },[demo,scenarioId,localId]);

  function change(patch:Partial<SolarInput>){
    setInput(v=>({...v,...patch}));setStale(!!estimateResult);setStatus("");setNeedsLogin(false);
  }
  function selectMode(mode:SolarInput["usage"]["mode"]){
    if(mode==="monthly")change({usage:{mode,monthlyKwh:monthly}});
    else change({usage:{mode,monthlyKwh:typical}});
  }
  function reset(){
    abortRef.current?.abort();setBusy(false);
    setForm(sampleInput);setPresetVersion("");setFieldErrors({});setResult(undefined);setSaved(undefined);setSavedOnDevice(undefined);setTitle("");setStatus("");setError("");setStale(false);setAllowEdit(false);setRequested(false);setNeedsLogin(false);setStep(0);clean();
  }
  async function compare(){
    if(busy)return;
    setError("");setStatus("");setFieldErrors({});setNeedsLogin(false);
    const parsed=estimateSchema.safeParse(input);
    if(!parsed.success){
      const next=Object.fromEntries(parsed.error.issues.map(i=>[i.path.join("."),i.message]));
      setFieldErrors(next);
      const first=parsed.error.issues[0]?.path[0];
      setStep(first==="systems"?1:first==="location"||first==="usage"?0:2);
      setError(tr("Check the inputs and fill every required field with a value in range.","ଆବଶ୍ୟକ ତଥ୍ୟ ଯାଞ୍ଚ କରି ସଠିକ୍ ସୀମା ଭିତରେ ମୂଲ୍ୟ ଦିଅନ୍ତୁ।"));return;
    }
    const ctrl=new AbortController();abortRef.current=ctrl;
    setBusy(true);
    try{
      const r=await fetch("/api/estimate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(parsed.data),signal:ctrl.signal});
      const d=await r.json();
      if(!r.ok)throw new Error(d.error??"An estimate could not be calculated.");
      setResult(selected?{...d,tariffPresetVersion:selected.version}:d);setStale(false);setRequested(true);setReportDate(new Date().toISOString().slice(0,10));
      requestAnimationFrame(()=>{resultRef.current?.focus({preventScroll:true});if(window.matchMedia("(max-width: 900px)").matches) resultRef.current?.scrollIntoView({block:"start"})});
    }catch(e){if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:"Try comparing again.")}
    finally{if(!ctrl.signal.aborted)setBusy(false)}
  }
  async function save(){
    if(!estimateResult||stale)return;
    setStatus("");setError("");setNeedsLogin(false);
    if(!title.trim()){setStatus(tr("Enter a scenario name first.","ପ୍ରଥମେ ପରିଦୃଶ୍ୟର ନାମ ଦିଅନ୍ତୁ।"));return}
    setBusy(true);
    try{
      const isUpdate=!!saved&&allowEdit;
      const r=await fetch(isUpdate?`/api/scenarios/${encodeURIComponent(saved.id)}`:"/api/scenarios",{method:isUpdate?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:title.trim(),input:estimateResult.input,...(presetVersion?{tariffPresetVersion:presetVersion}:{})})});
      if(r.status===401){
        local({input:estimateResult.input,title,tariffPresetVersion:presetVersion});setNeedsLogin(true);setStatus(tr("Sign in to save your comparison. Your current inputs will be waiting.","ତୁଳନା ସେଭ୍ କରିବାକୁ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ। ଆପଣଙ୍କ ତଥ୍ୟ ରହିବ।"));
        return;
      }
      const d=await r.json();
      if(!r.ok||!d.scenario?.latest)throw new Error(d.error??"Your scenario could not be saved.");
      const v=d.scenario as Saved;
      setSaved(v);setSavedOnDevice(undefined);setTitle(v.title);setResult(v.latest.output);setReportDate(v.latest.created_at.slice(0,10));setAllowEdit(false);clean();setStatus(isUpdate?"Saved a new version. The previous result is still in your history.":"Scenario saved to your dashboard.");
    }catch(e){setStatus(e instanceof Error?e.message:"Your scenario could not be saved.")}
    finally{setBusy(false)}
  }
  function saveOnDevice(){
    if(!estimateResult||stale)return;
    setStatus("");setNeedsLogin(false);
    try {
      const wasSaved=!!savedOnDevice;
      const v=saveLocalScenario({
        ...(savedOnDevice?{id:savedOnDevice.id}:{}),
        title:title.trim()||`${estimateResult.input.location} · ${estimateResult.options.map(o=>number(o.system.sizeKw)+" kW").join(" vs ")}`.slice(0,100),
        input:estimateResult.input,result:estimateResult,
      });
      setSavedOnDevice(v);setSaved(undefined);setTitle(v.title);setAllowEdit(false);
      setReportDate(v.updatedAt.slice(0,10));
      setStatus(wasSaved?"Comparison updated on this device.":"Comparison saved on this device.");
    }catch(e){setStatus(e instanceof Error?e.message:"Couldn’t save on this device.")}
  }
  function csv(){
    if(!estimateResult)return;
    const url=URL.createObjectURL(new Blob(["\uFEFF",reportCsv(estimateResult,reportDate?new Date(reportDate+"T00:00:00Z"):undefined)],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="suryasight-comparison.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function edit(){
    if(saved||savedOnDevice){setAllowEdit(true);setStale(true)}
    setStep(0);formRef.current?.scrollIntoView({block:"start"});
    formRef.current?.querySelector<HTMLInputElement>("input")?.focus({preventScroll:true});
  }
  const currentInput=estimateResult?.input;
  const locked=!!(saved||savedOnDevice)&&!allowEdit;
  const old=!!saved&&(saved.latest.engine_version!==ENGINE_VERSION||(saved.latest.tariff_preset_version.startsWith("illustrative-")&&saved.latest.tariff_preset_version!==TARIFF_PRESET_VERSION));
  const err=(key:string)=>errors[key] ? tr("Enter a value in the allowed range.","ସଠିକ୍ ସୀମା ଭିତରେ ମୂଲ୍ୟ ଦିଅନ୍ତୁ।") : undefined;
  return <main className={s.shell} lang={lang==="or"?"or":"en"}>
    <div className={s.pageHeader}>
      <div>
        <p className={s.eyebrow}>SURYASIGHT / ESTIMATOR <span className={s.badge}>{tr("Illustrative yield model","ଉଦାହରଣ ଉତ୍ପାଦନ ମଡେଲ୍")}</span></p>
        <h1>{tr("Compare rooftop solar","ଛାତ ସୋଲାର ବିକଳ୍ପ ତୁଳନା")}</h1>
        <p>{tr("Find out how two system sizes change your electricity costs, exports and payback.","ଦୁଇଟି ସୋଲାର କ୍ଷମତା ପାଇଁ ବିଦ୍ୟୁତ ଖର୍ଚ୍ଚ, ଗ୍ରିଡ୍‌କୁ ଯୋଗାଣ ଏବଂ ନିବେଶ ଫେରସ୍ତ ତୁଳନା କରନ୍ତୁ।")}</p>
      </div>
    </div>
    <div className={s.layout}>
      <form ref={formRef} className={s.form} noValidate onSubmit={e=>{e.preventDefault();void compare()}}>
        <div className={s.formHead}><h2>{tr("Household inputs","ଘରର ତଥ୍ୟ")}</h2><button type="button" onClick={reset} className={s.link}>{tr("Reset","ପୁନଃସେଟ୍")}</button></div>
        {locked&&<p className={s.notice}>{savedOnDevice?"Showing the comparison saved on this device.":"Showing the original account version."} Edit assumptions to calculate again.</p>}
        <nav className={s.steps} aria-label="Input steps">{headings.map(([en,or],i)=><button type="button" key={en} onClick={()=>setStep(i)} aria-current={step===i?"step":undefined}><span>{i+1}</span> {tr(en,or)}</button>)}</nav>
        <fieldset disabled={locked} className={step===0?s.active:""}>
          <legend><b>01</b> {tr(...headings[0] as [string,string])}</legend>
          <label className={s.field}>{tr("Odisha district or town","ଓଡ଼ିଶା ଜିଲ୍ଲା କିମ୍ବା ସହର")}<select value={districts.includes(input.location)?input.location:"custom"} onChange={e=>change({location:e.target.value==="custom"?"":e.target.value})}>{districts.map(d=><option key={d}>{d}</option>)}<option value="custom">{tr("Other / enter town","ଅନ୍ୟ / ସହରର ନାମ ଦିଅନ୍ତୁ")}</option></select></label>
          {!districts.includes(input.location)&&<label className={s.field}>{tr("Town name","ସହରର ନାମ")}<input autoComplete="off" maxLength={100} value={input.location} aria-invalid={!!err("location")} onChange={e=>change({location:e.target.value})}/>{err("location")&&<small className={s.error}>{err("location")}</small>}</label>}
          <p className={s.muted}>{tr("Location labels your comparison. The synthetic yield is the same for every district.","ଜିଲ୍ଲା କେବଳ ତୁଳନାର ନାମ ପାଇଁ। ସମସ୍ତ ଜିଲ୍ଲା ପାଇଁ ନମୁନା ଉତ୍ପାଦନ ସମାନ।")}</p>
          <div className={s.mix} role="group" aria-label="Consumption mode"><button type="button" aria-pressed={input.usage.mode==="typical"} onClick={()=>selectMode("typical")}>{tr("Typical month","ସାଧାରଣ ମାସ")}</button><button type="button" aria-pressed={input.usage.mode==="monthly"} onClick={()=>selectMode("monthly")}>{tr("12 monthly values","୧୨ ମାସର ବ୍ୟବହାର")}</button></div>
          {input.usage.mode==="typical"?<Numeric label={tr("Monthly consumption","ମାସିକ ବିଦ୍ୟୁତ ବ୍ୟବହାର")} unit="kWh" value={typical} max={100000} error={err("usage.monthlyKwh")} onChange={v=>{setTypical(v);change({usage:{mode:"typical",monthlyKwh:v}})}}/>:
          <div className={s.monthFields}>{monthly.map((v,i)=><Numeric key={i} label={MONTHS[i]} unit="kWh" value={v} max={100000} error={err(`usage.monthlyKwh.${i}`)} onChange={newValue=>{const values=monthly.map((x,j)=>i===j?newValue:x);setMonthly(values);change({usage:{mode:"monthly",monthlyKwh:values}})}}/>)}</div>}
        </fieldset>
        <fieldset disabled={locked} className={step===1?s.active:""}>
          <legend><b>02</b> {tr(...headings[1] as [string,string])}</legend>
          {input.systems.map((o,i)=><div className={s.systemFields} key={i}><strong>{tr("Option","ବିକଳ୍ପ")} {i+1}</strong>
          {([["sizeKw","Panel capacity","ପ୍ୟାନେଲ୍ କ୍ଷମତା","kW",100],["upfrontCost","Upfront installation cost","ସ୍ଥାପନ ଖର୍ଚ୍ଚ","₹",100000000],["annualMaintenance","Annual maintenance","ବାର୍ଷିକ ରକ୍ଷଣାବେକ୍ଷଣ","₹/yr",10000000]] as const).map(([k,label,or,unit,max])=><Numeric key={k} label={tr(label,or)} unit={unit} max={max} value={o[k]} error={err(`systems.${i}.${k}`)} onChange={v=>{const next=[...input.systems] as SolarInput["systems"];next[i]={...next[i],[k]:v};change({systems:next})}}/>)}
          </div>)}
          <p className={s.muted}>{tr("Default costs are illustrative examples, not installation quotes.","ଏହି ଖର୍ଚ୍ଚ ଉଦାହରଣ ପାଇଁ; ଏହା ସ୍ଥାପନ ମୂଲ୍ୟ ପ୍ରସ୍ତାବ ନୁହେଁ।")}</p>
        </fieldset>
        <fieldset disabled={locked} className={step===2?s.active:""}>
          <legend><b>03</b> {tr(...headings[2] as [string,string])}</legend>
          {presets.length>0&&<label className={s.field}>{tr("Published rate presets","ପ୍ରକାଶିତ ବିଦ୍ୟୁତ ଦର")}<select value={selected?.version??""} onChange={e=>{
            const v=presets.find(p=>p.version===e.target.value);
            setPresetVersion(v?.version??"");
            if(v)change({importRate:Number(v.import_rate),exportRate:Number(v.export_rate)});
            else setStale(!!estimateResult);
          }}><option value="">{tr("Enter your own assumptions","ନିଜ ଅନୁମାନ ଦିଅନ୍ତୁ")}</option>{presets.map(p=><option key={p.version} value={p.version}>{p.label}{p.region?` · ${p.region}`:""}{p.is_demo?" (illustrative)":""}</option>)}</select></label>}
          {selected&&<p className={s.muted}>{selected.applicability} · Effective {selected.effective_date} · This calculator still uses a flat-rate estimate.</p>}
          <Numeric label={tr("Grid import rate","ଗ୍ରିଡ୍‌ରୁ କିଣିବା ଦର")} unit="₹/kWh" value={input.importRate} max={100} onChange={v=>{setPresetVersion("");change({importRate:v})}} error={err("importRate")}/>
          <Numeric label={tr("Grid export credit","ଗ୍ରିଡ୍‌କୁ ଯୋଗାଇବା କ୍ରେଡିଟ୍")} unit="₹/kWh" value={input.exportRate} max={100} onChange={v=>{setPresetVersion("");change({exportRate:v})}} error={err("exportRate")}/>
          <Numeric label={tr("Assumed solar used at home","ଘରେ ବ୍ୟବହୃତ ହେବାର ଅନୁମାନ")} unit="%" value={input.selfConsumption*100} max={100} onChange={v=>change({selfConsumption:v/100})} error={err("selfConsumption")}/>
          <p className={s.muted}>Import is what you pay per unit. Export credit is what your scenario receives per unit sent to the grid. Enter your own assumptions, not a full bill.</p>
          <details className={s.details} open={err("yieldScale")?true:undefined}><summary>{tr("Optional assumptions","ଅତିରିକ୍ତ ଅନୁମାନ")}</summary>
            <Numeric label={tr("Synthetic yield factor","ନମୁନା ଉତ୍ପାଦନ ଗୁଣକ")} unit="×" value={input.yieldScale??1} max={2} onChange={v=>change({yieldScale:v})} error={err("yieldScale")}/>
            <p className={s.muted}>1.0 uses the standard synthetic profile; 0.8 means 20% lower output.</p>
          </details>
        </fieldset>
        <div className={s.mobileNav}>
          {step>0&&<button type="button" className={s.secondary} onClick={()=>setStep(step-1)}>{tr("Previous","ପୂର୍ବ")}</button>}
          {step<2&&<button type="button" className={s.secondary} onClick={()=>setStep(step+1)}>{tr("Next step","ପରବର୍ତ୍ତୀ")}</button>}
        </div>
        {formError&&<p className={s.error} role="alert">{formError}</p>}
        {needsLogin&&!estimateResult&&<p><a href={`/login?next=${encodeURIComponent(`/calculator?scenario=${scenarioId??""}`)}`}>{tr("Sign in to your saved scenario","ସେଭ୍ ହୋଇଥିବା ତୁଳନା ପାଇଁ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ")}</a></p>}
        {!locked&&<div className={s.sticky}><button className={s.primary} type="submit" disabled={busy}>{busy?tr("Calculating…","ଗଣନା ଚାଲିଛି…"):tr("Compare systems","ସିଷ୍ଟମ୍ ତୁଳନା କରନ୍ତୁ")} <span aria-hidden="true">→</span></button></div>}
      </form>
      <section ref={resultRef} tabIndex={-1} className={s.results} aria-label="Comparison results">
        <div className={s.resultsHeading}><div><p className={s.eyebrow}>{tr("THE COMPARISON","ସୋଲାର ତୁଳନା")}</p><h2>{saved?.title??savedOnDevice?.title??tr("Your solar estimate","ଆପଣଙ୍କ ସୋଲାର ଅନୁମାନ")}</h2></div>{requested&&<span className={s.badge}>{tr("Illustrative","ଉଦାହରଣ")}</span>}</div>
        {!estimateResult?<div className={s.empty}><span aria-hidden="true">☀</span><h3>{busy?tr("Loading comparison…","ତୁଳନା ଲୋଡ୍ ହେଉଛି…"):tr("Ready when you are","ତୁଳନା ପାଇଁ ପ୍ରସ୍ତୁତ")}</h3>
          <p>{tr("Enter your household details and compare two sizes to see energy, bill benefit, and payback.","ଦୁଇଟି ସୋଲାର ବିକଳ୍ପ ପାଇଁ ଘରର ତଥ୍ୟ ଦିଅନ୍ତୁ।")}</p>
          {!busy&&<a className={s.secondary} href="/calculator?sample=1">{tr("Try the sample household","ନମୁନା ଘର ଦେଖନ୍ତୁ")}</a>}
        </div>:<>
          <nav className={s.resultNav} aria-label={tr("Comparison shortcuts","ତୁଳନା ସର୍ଟକଟ୍")}>
            <a href="#payback-planner">{tr("25-year planner","୨୫ ବର୍ଷର ଯୋଜନା")}</a>
            <button type="button" onClick={csv}>{tr("Download CSV","CSV ଡାଉନଲୋଡ୍")}</button>
            {!locked?<a href="#comparison-save">{tr("Save comparison","ତୁଳନା ସେଭ୍")}</a>:<a href="/saved">{tr("Saved comparisons","ସେଭ୍ ହୋଇଥିବା ତୁଳନା")}</a>}
          </nav>
          {stale&&<p className={s.notice} role="status">Inputs have changed or are being edited. Compare again to update these results.</p>}
          {old&&!allowEdit&&<p className={s.notice}>This saved version uses an older engine or preset. Its original values are shown. Edit assumptions to calculate and save a new version.</p>}
          <Details result={estimateResult} tr={tr}>
            <div className={s.actions}>
              <button type="button" className={s.secondary} onClick={edit}>{old?tr("Edit & recalculate","ବଦଳାଇ ପୁଣି ଗଣନା କରନ୍ତୁ"):tr("Edit assumptions","ଅନୁମାନ ବଦଳାନ୍ତୁ")}</button>
              <button type="button" className={s.secondary} onClick={()=>{setSaved(undefined);setSavedOnDevice(undefined);setAllowEdit(false);if(old)setStale(true);setTitle(t=>t?`${t} copy`:"");setStatus("Duplicated locally. Compare again after any changes.");}}>{tr("Duplicate and compare","ନକଲ କରି ତୁଳନା କରନ୍ତୁ")}</button>
              <button type="button" className={s.secondary} onClick={csv}>{tr("Download CSV","CSV ଡାଉନଲୋଡ୍")}</button>
              <button type="button" className={s.secondary} onClick={()=>window.print()}>{tr("Print / Save as PDF","ପ୍ରିଣ୍ଟ / PDF ରଖନ୍ତୁ")}</button>
            </div>
            {!locked&&<div className={s.saveBox} id="comparison-save">
              <div className={s.save}><label className={s.field}>{tr("Scenario name","ପରିଦୃଶ୍ୟ ନାମ")}<input placeholder="e.g. Khordha rooftop" value={title} maxLength={100} onChange={e=>setTitle(e.target.value)}/></label>
                <button type="button" className={s.primary} disabled={busy||stale} onClick={saveOnDevice}>{savedOnDevice?tr("Update device copy","ଡିଭାଇସ୍ କପି ଅପଡେଟ୍"):tr("Save on this device","ଏହି ଡିଭାଇସ୍‌ରେ ସେଭ୍")}</button>
                {cloudEnabled&&<button type="button" className={s.secondary} disabled={busy||stale} onClick={save}>{saved?tr("Save account version","ଆକାଉଣ୍ଟ ସଂସ୍କରଣ ସେଭ୍"):tr("Save to account","ଆକାଉଣ୍ଟରେ ସେଭ୍")}</button>}
              </div>
              <p>Device saves stay in this browser. No account required. Clearing site data removes them.</p>
            </div>}
            <a className={s.link} href="/saved">{tr("Open saved comparisons","ସେଭ୍ ହୋଇଥିବା ତୁଳନା ଖୋଲନ୍ତୁ")} →</a>
            {status&&<p className={s.notice} role="status">{status}</p>}
            {needsLogin&&<a className={s.secondary} href="/login?next=%2Fcalculator">{tr("Sign in to save","ସେଭ୍ କରିବାକୁ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ")}</a>}
          </Details>
        </>}
      </section>
    </div>
    {estimateResult&&currentInput&&<section className={s.print}>
      <h1>SuryaSight • Rooftop solar comparison</h1>
      <p>Report date: {reportDate} (UTC) · {estimateResult.dataMode} · Engine {estimateResult.engineVersion} · Preset {estimateResult.tariffPresetVersion}</p>
      <p>{currentInput.location} · Imports ₹{number(currentInput.importRate)}/kWh · Credits ₹{number(currentInput.exportRate)}/kWh · {number(currentInput.selfConsumption*100)}% self-consumption</p>
      <p>Yield profile (kWh/kW): {estimateResult.yieldProfile.join(", ")} × {number(estimateResult.yieldScale)}.</p>
      {estimateResult.options.map((o,i)=><section key={i}><h2>Option {i+1} · {number(o.system.sizeKw)} kW</h2>
        <p>Upfront {money(o.system.upfrontCost)} · Annual maintenance {money(o.annual.maintenance)} · Bill benefit {money(o.annual.billBenefit)} · Net annual benefit {money(o.annual.netBenefit)} · {o.paybackYears===null?"No payback under these assumptions":`Payback ${number(o.paybackYears)} years`}</p><MonthlyTable option={o} index={i}/></section>)}
      <p>Illustrative flat-rate calculations, not an official tariff or bill reproduction. Excludes fixed charges, slab rates, credit rollover, actual settlement and subsidy eligibility. Monthly consumption cannot reveal daytime power use.</p>
    </section>}
  </main>
}
