import type {SolarEstimate} from "@/lib/solar";
const inr=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0});
export function HomePreview({odia,compare}:{odia:boolean;compare:SolarEstimate}){
  return <div className="mini"><div className="mini-head"><span>{odia?"ବାର୍ଷିକ ବିଲ୍ ଲାଭ":"Annual bill benefit"}</span><span>{odia?"ଉଦାହରଣ":"Illustrative"}</span></div><div className="mini-options">{compare.options.map((option,i)=><div key={i}><span>{option.system.sizeKw} kW</span><strong>{inr.format(option.annual.billBenefit)}</strong></div>)}</div></div>;
}
