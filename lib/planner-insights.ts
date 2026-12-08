import { estimateSchema, type SolarEstimate, type SolarInput } from "./solar";

type SystemEconomics = { upfrontCost:number; netAnnualBenefit:number };
export const PLANNING_YEARS = 25;

export function cashflowProjection(
  options: readonly [SystemEconomics,SystemEconomics],
  years = PLANNING_YEARS,
) {
  return Array.from({length:years+1},(_,year)=>({
    year,
    optionA:year*options[0].netAnnualBenefit-options[0].upfrontCost,
    optionB:year*options[1].netAnnualBenefit-options[1].upfrontCost,
  }));
}

export function budgetSensitivity(options: readonly [SystemEconomics,SystemEconomics], budget:number) {
  return [0,.1,.2].map(overrun=>({overrun,options:options.map(({upfrontCost,netAnnualBenefit})=>{
    const installCost=upfrontCost*(1+overrun);
    return {installCost,remainingBudget:budget-installCost,paybackYears:netAnnualBenefit>0?installCost/netAnnualBenefit:null};
  })}));
}

export type LocalScenario = {id:string;title:string;input:SolarInput;result:SolarEstimate;createdAt:string;updatedAt:string};
type LocalScenarioDraft = Pick<LocalScenario,"title"|"input"|"result"> & {id?:string};

export const LOCAL_SCENARIOS_KEY="suryasight:scenarios:v1";
const HOSTING_ERROR="This browser could not save the scenario. Check site storage and try again.";
const isRecord=(value:unknown):value is Record<string,unknown> => !!value&&typeof value==="object";
const finite=(value:unknown):value is number => typeof value==="number"&&Number.isFinite(value);
const validISO=(value:unknown):value is string=>typeof value==="string"&&Number.isFinite(Date.parse(value));
const metrics=["generation","homeUse","gridExports","gridImports","avoidedPurchases","exportCredit","billBenefit"];
const annualMetrics=[...metrics,"maintenance","netBenefit"];
const validOption=(option:unknown)=>isRecord(option)&&isRecord(option.system)&&["sizeKw","upfrontCost","annualMaintenance"].every(k=>finite((option.system as Record<string,unknown>)[k]))&&
  isRecord(option.annual)&&annualMetrics.every(k=>finite((option.annual as Record<string,unknown>)[k]))&&
  (option.paybackYears===null||finite(option.paybackYears))&&Array.isArray(option.monthly)&&option.monthly.length===12&&
  option.monthly.every(m=>isRecord(m)&&typeof m.month==="string"&&[...metrics,"consumption"].every(k=>finite(m[k])));
const validResult=(r:unknown):r is SolarEstimate=>isRecord(r)&&estimateSchema.safeParse(r.input).success&&
  ["engineVersion","tariffPresetVersion","dataMode"].every(k=>typeof r[k]==="string")&&
  finite(r.yieldScale)&&Array.isArray(r.yieldProfile)&&r.yieldProfile.length===12&&r.yieldProfile.every(finite)&&
  Array.isArray(r.options)&&r.options.length===2&&r.options.every(validOption)&&Array.isArray(r.sensitivity)&&
  r.sensitivity.every(x=>isRecord(x)&&typeof x.label==="string"&&finite(x.multiplier)&&Array.isArray(x.billBenefits)&&x.billBenefits.length===2&&x.billBenefits.every(finite));
const validRow=(value:unknown):value is LocalScenario=>isRecord(value)&&typeof value.id==="string"&&typeof value.title==="string"&&
  validISO(value.createdAt)&&validISO(value.updatedAt)&&estimateSchema.safeParse(value.input).success&&validResult(value.result);

function readRows(storage:Storage):LocalScenario[] {
  const raw=storage.getItem(LOCAL_SCENARIOS_KEY);
  if(!raw)return [];
  try {const decoded:unknown=JSON.parse(raw);return Array.isArray(decoded)?decoded.filter(validRow):[];}
  catch{return [];}
}

export function listLocalScenarios():LocalScenario[] {
  try{return readRows(localStorage)}catch{return []}
}

export function getLocalScenario(id:string):LocalScenario|undefined {
  return listLocalScenarios().find(s=>s.id===id);
}

export function saveLocalScenario(draft:LocalScenarioDraft):LocalScenario {
  const title=draft.title.trim();
  if(!title||title.length>100)throw new Error("Enter a name of 1 to 100 characters.");
  const input=estimateSchema.parse(draft.input);
  if(!validResult(draft.result))throw new Error("Compare systems before saving.");
  let storage:Storage,scenarios:LocalScenario[];
  try{storage=localStorage;scenarios=readRows(storage)}catch{throw new Error(HOSTING_ERROR)}
  const existing=draft.id?scenarios.find(s=>s.id===draft.id):undefined;
  if(draft.id&&!existing)throw new Error("This scenario is no longer on this device. Save it as a new comparison.");
  if(!existing&&scenarios.length>=35)throw new Error("This device has 35 saved scenarios. Delete one before saving another.");
  const now=new Date().toISOString();
  const id=existing?.id??(typeof crypto!=="undefined"&&typeof crypto.randomUUID==="function"?crypto.randomUUID():`${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const scenario:LocalScenario={id,title,input,result:draft.result,createdAt:existing?.createdAt??now,updatedAt:now};
  try{storage.setItem(LOCAL_SCENARIOS_KEY,JSON.stringify([scenario,...scenarios.filter(s=>s.id!==id)]));}
  catch{throw new Error(HOSTING_ERROR)}
  return scenario;
}

export function deleteLocalScenario(id:string):void {
  try{
    const scenarios=readRows(localStorage);
    if(scenarios.some(s=>s.id===id))localStorage.setItem(LOCAL_SCENARIOS_KEY,JSON.stringify(scenarios.filter(s=>s.id!==id)));
  }catch{throw new Error("This browser could not remove the scenario. Check site storage and try again.")}
}
