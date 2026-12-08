import type {Metadata} from "next";
import Link from "next/link";
import {cookies} from "next/headers";
import {ArrowRight} from "lucide-react";
import {MONTHS,YIELD_PROFILE,ENGINE_VERSION} from "@/lib/solar";

export const metadata:Metadata={title:"Methodology"};
export default async function Methodology(){
  const odia=(await cookies()).get("suryasight-language")?.value==="or";
  return <main className="container method">
    <p className="eyebrow">{odia?"ତଥ୍ୟ ଓ ଅନୁମାନ":"Data & assumptions"}</p>
    <h1>{odia?"ଅନୁମାନ କିପରି ଗଣାଯାଏ":"How the estimate works."}</h1>
    <p className="section-description">{odia?"SuryaSight ଏକ ତୁଳନା ଉପକରଣ। ଦେଖାଯାଉଥିବା ସଞ୍ଚୟ କୃତ୍ରିମ ଉଦାହରଣ, ସରକାରୀ ବିଦ୍ୟୁତ ଦର ନୁହେଁ।":"SuryaSight is a flat-rate planning tool, not a bill replica or a provider quote. The model separates power used at home from power sent to the grid so you can see what drives the result."}</p>
    <section>
      <h2>{odia?"ମାସିକ ଗଣନା":"The monthly calculation"}</h2>
      <ol>
        <li><strong>Generation (kWh)</strong> = system capacity (kW) × monthly yield (kWh/kW).</li>
        <li><strong>Home use</strong> = the smaller of household consumption and generation × assumed self-consumption.</li>
        <li><strong>Grid exports</strong> = generation − home use. <strong>Grid imports</strong> = consumption − home use.</li>
        <li><strong>Bill benefit</strong> = home use × import rate + grid exports × export credit rate.</li>
        <li><strong>Net annual benefit</strong> = annual bill benefit − annual maintenance.</li>
        <li><strong>Simple payback</strong> = upfront cost ÷ net annual benefit. If net benefit is zero or less, there is no payback under those inputs.</li>
      </ol>
    </section>
    <section>
      <h2>{odia?"ଉଦାହରଣ":"Worked example: 3 kW"}</h2>
      <p>A 300 kWh/month household uses 60% of its solar generation directly. The demo produces 3,600 kWh/year. Of that, 2,160 kWh is used at home and 1,440 kWh is exported.</p>
      <p className="mt-3"><strong>₹12,960</strong> avoided purchases at ₹6/kWh + <strong>₹3,600</strong> export credits at ₹2.50/kWh = <strong>₹16,560</strong> annual bill benefit before maintenance. With illustrative costs of ₹1,55,000 upfront and ₹1,600 per year to maintain, estimated simple payback is about <strong>10.4 years</strong>.</p>
    </section>
    <section>
      <h2>{odia?"କୃତ୍ରିମ ତଥ୍ୟ ଓ ସୀମା":"Synthetic demo data and its limits"}</h2>
      <p>Engine <strong>{ENGINE_VERSION}</strong> uses an invented profile totaling 1,200 kWh/kW/year. Every location uses the same profile. Rates and system costs are examples, not official tariffs or installer quotes.</p>
      <details className="mt-4"><summary>View monthly yield values, kWh/kW</summary><dl className="grid grid-cols-3 sm:grid-cols-6 gap-3">{MONTHS.map((m,i)=><div key={m}><dt>{m}</dt><dd>{YIELD_PROFILE[i]}</dd></div>)}</dl></details>
      <p className="mt-3">Sensitivity cases vary assumed yield by −20%, 0%, and +20%; these are scenarios, not confidence intervals. Monthly consumption cannot identify daytime use. Roof shade, orientation, slab rates, fixed charges, settlement, financing, degradation, and subsidies are not modelled.</p>
    </section>
    <section>
      <h2>{odia?"ଗୋପନୀୟତା":"Privacy"}</h2>
      <p>Comparing and exporting work without an account. Guest estimates are not saved to the database; a temporary draft can stay in your browser if you sign in to save. Only signed-in owners can access their saved comparisons. No bill upload is required and no organizer data is used in the demo.</p>
    </section>
    <section>
      <h2>{odia?"ଶବ୍ଦକୋଷ":"Glossary"}</h2>
      <dl><dt>kW</dt><dd>The power capacity of a solar system.</dd><dt>kWh</dt><dd>A unit of energy. Running a 1 kW appliance for one hour uses 1 kWh.</dd><dt>Import rate</dt><dd>What you pay for a unit of electricity from the grid.</dd><dt>Export credit</dt><dd>The assumed value of a unit sent to the grid.</dd><dt>Payback</dt><dd>An estimate of how long annual net savings take to recover upfront cost.</dd></dl>
    </section>
    <Link className="button" href="/calculator?sample=1">{odia?"ନମୁନା ଘର ଦେଖନ୍ତୁ":"Try sample household"} <ArrowRight size={18}/></Link>
  </main>;
}
