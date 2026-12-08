"use client";
import {useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowUpRight, Gauge} from "lucide-react";
import {estimate, sampleInput, type SolarInput} from "@/lib/solar";

const rupees = new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0});
export function QuickPlanner({odia}:{odia:boolean}) {
  const router=useRouter();
  const [usage,setUsage]=useState("300");
  const [credit,setCredit]=useState("6");
  const [notice,setNotice]=useState("");
  const kWh=Number(usage), rate=Number(credit);
  const valid=usage.trim()!==""&&credit.trim()!==""&&Number.isFinite(kWh)&&Number.isFinite(rate)&&kWh>=0&&kWh<=100000&&rate>=0&&rate<=100;
  const input=useMemo<SolarInput|undefined>(()=>valid?{...sampleInput,usage:{mode:"typical",monthlyKwh:kWh},importRate:rate}:undefined,[kWh,rate,valid]);
  const result=useMemo(()=>input?estimate(input):undefined,[input]);
  function open(){
    if(!input)return;
    try{sessionStorage.setItem("suryasight:draft",JSON.stringify({input,title:""}));}catch{setNotice(odia?"ବ୍ରାଉଜର ତଥ୍ୟ ରଖିପାରିଲା ନାହିଁ।":"Browser storage is unavailable. Open the full calculator and re-enter the values.");return}
    router.push("/calculator?from=quick");
  }
  const t=(en:string,or:string)=>odia?or:en;
  return <form className="quick-planner" aria-label={t("Quick solar estimate","ଶୀଘ୍ର ସୌର ଅନୁମାନ")} onSubmit={e=>{e.preventDefault();open()}}>
    <div className="quick-title"><span className="quick-icon"><Gauge size={17}/></span><div><h2>{t("Quick estimate","ଶୀଘ୍ର ଅନୁମାନ")}</h2><p>{t("Change the inputs to see the difference.","ପାର୍ଥକ୍ୟ ଦେଖିବାକୁ ମୂଲ୍ୟ ବଦଳାନ୍ତୁ।")}</p></div></div>
    <div className="quick-fields">
      <label>{t("Monthly use","ମାସିକ ବ୍ୟବହାର")}<span><input type="number" value={usage} onChange={e=>setUsage(e.target.value)} min="0" max="100000" step="any" required aria-label={t("Quick monthly electricity use","ମାସିକ ବିଦ୍ୟୁତ ବ୍ୟବହାର")}/><small>kWh</small></span></label>
      <label>{t("Grid rate","ଗ୍ରିଡ୍ ବିଦ୍ୟୁତ ଦର")}<span><input type="number" value={credit} onChange={e=>setCredit(e.target.value)} min="0" max="100" step="any" required aria-label={t("Quick grid import rate","ଗ୍ରିଡ୍‌ରୁ କିଣିବା ଦର")}/><small>₹/kWh</small></span></label>
    </div>
    <div className="quick-output" aria-live="polite">
      {result?.options.map((option,i)=><div key={i}><span>{option.system.sizeKw} kW</span><strong>{rupees.format(option.annual.billBenefit)}</strong></div>)??<p>{t("Enter electricity use and a rate in the allowed range.","ସଠିକ୍ ସୀମା ଭିତରେ ବ୍ୟବହାର ଏବଂ ଦର ଦିଅନ୍ତୁ।")}</p>}
    </div>
    <div className="quick-foot"><p>{t("Annual bill benefit, before maintenance. Uses illustrative yield, 60% home use and ₹2.50/kWh export credit.","ରକ୍ଷଣାବେକ୍ଷଣ ପୂର୍ବର ବାର୍ଷିକ ଲାଭ। ନମୁନା ଉତ୍ପାଦନ, ୬୦% ଘରେ ବ୍ୟବହାର ଓ ₹୨.୫୦/kWh ଗ୍ରିଡ୍ କ୍ରେଡିଟ୍।")}</p>
      <button type="submit" className="quick-submit" disabled={!valid}>{t("Open exact comparison","ଏହି ତୁଳନା ଖୋଲନ୍ତୁ")} <ArrowUpRight size={16}/></button>
    </div>
    {notice&&<p className="quick-notice" role="status">{notice}</p>}
  </form>;
}
