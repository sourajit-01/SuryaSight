import Image from "next/image";
import Link from "next/link";
import {cookies} from "next/headers";
import {ArrowRight, ArrowUpRight, ChartNoAxesCombined, CircleHelp, ClipboardList, Download, FolderOpen, IndianRupee, MapPin, PanelsTopLeft, ShieldCheck, Sun} from "lucide-react";
import {QuickPlanner} from "./quick-planner";
import "./home.css";

export default async function Home(){
  const odia=(await cookies()).get("suryasight-language")?.value==="or";
  const t=(en:string,or:string)=>odia?or:en;
  const tools=[
    {Icon:PanelsTopLeft,n:"01",title:t("Compare two systems","ଦୁଇଟି ସିଷ୍ଟମ୍ ତୁଳନା"),body:t("Put two quotes side by side. See which gives you more value for the extra installation cost.","ଦୁଇଟି ସ୍ଥାପନ ପ୍ରସ୍ତାବର ଖର୍ଚ୍ଚ, ଉତ୍ପାଦନ ଏବଂ ଲାଭ ଦେଖନ୍ତୁ।"),href:"/calculator",link:t("Open calculator","ଗଣନା ଖୋଲନ୍ତୁ")},
    {Icon:ChartNoAxesCombined,n:"02",title:t("Look beyond year one","ପ୍ରଥମ ବର୍ଷ ପରେ ଦେଖନ୍ତୁ"),body:t("See when each option could recover its cost, and how it holds up when solar output changes.","ନିବେଶ କେବେ ଫେରିବ ଓ ସୌର ଉତ୍ପାଦନ ବଦଳିଲେ କିପରି ପ୍ରଭାବ ପଡ଼ିବ ଦେଖନ୍ତୁ।"),href:"/calculator",link:t("Explore payback","ନିବେଶ ଫେରସ୍ତ ଦେଖନ୍ତୁ")},
    {Icon:FolderOpen,n:"03",title:t("Keep your comparisons","ନିଜ ତୁଳନା ରଖନ୍ତୁ"),body:t("Save plans on this device, reopen them later, or take a CSV or printable report to an installer.","ଏହି ଡିଭାଇସ୍‌ରେ ଯୋଜନା ସେଭ୍ କରନ୍ତୁ, ପୁଣି ଖୋଲନ୍ତୁ କିମ୍ବା ରିପୋର୍ଟ ନିଅନ୍ତୁ।"),href:"/saved",link:t("View saved plans","ସେଭ୍ ଯୋଜନା ଦେଖନ୍ତୁ")}
  ];
  const faq=[
    [t("Which number should I take from my electricity bill?","ବିଲ୍‌ରୁ କେଉଁ ସଂଖ୍ୟା ନେବି?"),t("Use the electricity consumed in units (kWh), not the amount due. If your use varies by season, enter all 12 months in the full calculator.","ବିଲ୍‌ର ଟଙ୍କା ନୁହେଁ, kWh ବା ୟୁନିଟ୍ ଦିଅନ୍ତୁ। ଋତୁ ଅନୁଯାୟୀ ବ୍ୟବହାର ବଦଳିଲେ ୧୨ ମାସର ତଥ୍ୟ ଦିଅନ୍ତୁ।")],
    [t("Is the result an official bill or installer quote?","ଏହା କି ସରକାରୀ ବିଲ୍ ବା ସ୍ଥାପନ ଦର?"),t("No. SuryaSight uses a shared illustrative yield profile. Enter your own rates and quotes. Actual generation and grid credits depend on your roof and applicable rules.","ନା। ଏହା ନମୁନା ଉତ୍ପାଦନ ଉପରେ ଆଧାରିତ। ପ୍ରକୃତ ଉତ୍ପାଦନ ଛାତ ଏବଂ ନିୟମ ଉପରେ ନିର୍ଭର କରେ।")],
    [t("Where are my saved comparisons stored?","ମୋ ସେଭ୍ ତୁଳନା କେଉଁଠି ରହେ?"),t("Plans saved on this device stay in the current browser. Export a copy before clearing browser data or switching devices.","ସେଭ୍ ହୋଇଥିବା ଯୋଜନା ଏହି ବ୍ରାଉଜରରେ ରହେ। ଡିଭାଇସ୍ ବଦଳାଇବା ପୂର୍ବରୁ ଏକ କପି ଡାଉନଲୋଡ୍ କରନ୍ତୁ।")]
  ];
  return <main className="home-v2">
    <section className="sun-hero"><div className="container sun-layout">
      <div className="sun-copy">
        <p className="sun-kicker"><MapPin size={15}/> {t("Rooftop solar planner · Odisha","ଛାତ ସୌର ଯୋଜନା · ଓଡ଼ିଶା")}</p>
        <h1>{odia?<>ଆପଣଙ୍କ ଘର ପାଇଁ <em>ଠିକ୍ ସୌର କ୍ଷମତା।</em></>:<>Before you buy solar, <em>run the numbers.</em></>}</h1>
        <p className="sun-lead">{t("Compare rooftop sizes using your own electricity use and rates. See what you could save, how much power you’d send to the grid, and when the system could pay for itself.","ନିଜର ବିଦ୍ୟୁତ ବ୍ୟବହାର ଏବଂ ଦର ଦେଇ ଛାତ ସୌର କ୍ଷମତା, ବିଲ୍ ସଞ୍ଚୟ ଓ ନିବେଶ ଫେରସ୍ତ ତୁଳନା କରନ୍ତୁ।")}</p>
        <div className="sun-actions"><Link className="button sun-primary" href="/calculator">{t("Compare solar systems","ସୌର ସିଷ୍ଟମ୍ ତୁଳନା କରନ୍ତୁ")} <ArrowRight size={18}/></Link><Link className="button sun-quiet" href="/methodology">{t("How it works","କିପରି କାମ କରେ")} <ArrowUpRight size={16}/></Link></div>
        <span className="sun-privacy"><ShieldCheck size={16}/> {t("No bill upload or account required to compare.","ବିଲ୍ ଅପଲୋଡ୍ କିମ୍ବା ଆକାଉଣ୍ଟ ଦରକାର ନାହିଁ।")}</span>
        <div className="sun-art" aria-hidden><Image src="/rooftop.svg" alt="" width={620} height={398} priority unoptimized/><span><Sun size={16}/> {t("Plan from the roof down","ଛାତରୁ ଯୋଜନା ଆରମ୍ଭ")}</span></div>
      </div>
      <QuickPlanner odia={odia}/>
    </div></section>
    <section className="home-tools"><div className="container">
      <div className="home-section-label"><span>01</span> {t("Planning toolkit","ଯୋଜନା ଉପକରଣ")}</div>
      <h2>{t("Make the call with more than a quote.","ଦର ପ୍ରସ୍ତାବ ସହିତ ସମ୍ପୂର୍ଣ୍ଣ ହିସାବ ଦେଖନ୍ତୁ।")}</h2>
      <div className="home-tool-grid">{tools.map(({Icon,n,title,body,href,link})=><article key={n} className="home-tool"><div className="tool-top"><span><Icon size={22}/></span><small>{n}</small></div><h3>{title}</h3><p>{body}</p><Link href={href}>{link} <ArrowUpRight size={16}/></Link></article>)}</div>
    </div></section>
    <section className="container solar-checklist"><div className="checklist-copy">
      <div className="home-section-label"><span>02</span> {t("Before you start","ଆରମ୍ଭ ପୂର୍ବରୁ")}</div>
      <h2>{t("Three things to have handy.","ତିନୋଟି ଜିନିଷ ପ୍ରସ୍ତୁତ ରଖନ୍ତୁ।")}</h2>
      <p>{t("You can start with estimates and refine them once you have installer quotes. You don’t have to share a bill or an address.","ଆରମ୍ଭରେ ଅନୁମାନ ଦିଅନ୍ତୁ ଏବଂ ପରେ ପ୍ରକୃତ ଦର ମିଳିଲେ ବଦଳାନ୍ତୁ। ବିଲ୍ ବା ଠିକଣା ଦରକାର ନାହିଁ।")}</p>
      <Link href="/calculator" className="button">{t("Start a comparison","ତୁଳନା ଆରମ୍ଭ କରନ୍ତୁ")} <ArrowRight size={17}/></Link>
    </div><ul>
      <li><ClipboardList size={21}/><div><strong>{t("Your monthly units","ମାସିକ ୟୁନିଟ୍")}</strong><p>{t("Look for kWh on your electricity bill.","ବିଲ୍‌ରେ kWh ଦେଖନ୍ତୁ।")}</p></div></li>
      <li><IndianRupee size={21}/><div><strong>{t("Import and export rates","ଆମଦାନି ଓ ରପ୍ତାନି ଦର")}</strong><p>{t("What you pay the grid and what you receive for exports are separate.","ଗ୍ରିଡ୍‌ରୁ କିଣିବା ଓ ଗ୍ରିଡ୍‌କୁ ଦେବାର ଦର ଅଲଗା।")}</p></div></li>
      <li><Download size={21}/><div><strong>{t("Two system sizes and costs","ଦୁଇଟି ସିଷ୍ଟମ୍ ଏବଂ ଖର୍ଚ୍ଚ")}</strong><p>{t("Use upfront prices and annual maintenance to compare payback.","ନିବେଶ ତୁଳନା ପାଇଁ ସ୍ଥାପନ ଓ ରକ୍ଷଣାବେକ୍ଷଣ ଖର୍ଚ୍ଚ ଦିଅନ୍ତୁ।")}</p></div></li>
    </ul></section>
    <section className="questions-v2"><div className="container"><div><div className="home-section-label"><span>03</span> {t("Good to know","ଜାଣି ରଖନ୍ତୁ")}</div><h2>{t("How the numbers work.","ହିସାବ କିପରି କାମ କରେ।")}</h2><Link href="/methodology"><CircleHelp size={18}/> {t("Methodology & limits","ଗଣନା ପଦ୍ଧତି ଓ ସୀମା")}</Link></div><div>{faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></div></section>
  </main>;
}
