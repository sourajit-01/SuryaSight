import type {Metadata} from "next";
import Link from "next/link";
import {cookies} from "next/headers";
import {Sun, ArrowUpRight} from "lucide-react";
import "./globals.css";
import {LanguageToggle} from "./language-toggle";
import {supabaseConfig} from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: {default: "SuryaSight · Rooftop solar for Odisha",template: "%s · SuryaSight"},
  description: "Compare two rooftop solar sizes for your Odisha home, month by month, with clear assumptions and no bill uploads.",
  icons: {icon:"/suryasight.svg"}
};

export default async function Layout({children}:{children:React.ReactNode}) {
  const odia=(await cookies()).get("suryasight-language")?.value==="or";
  return <html lang={odia?"or":"en"}><body>
    <a className="skip-link" href="#main-content">{odia?"ମୁଖ୍ୟ ବିଷୟବସ୍ତୁକୁ ଯାଆନ୍ତୁ":"Skip to content"}</a>
    <header className="site-header"><div className="container nav-row">
      <Link href="/" className="wordmark" aria-label="SuryaSight home"><span className="logo"><Sun size={20} strokeWidth={2.3}/></span><span>Surya<span className="logo-ink">Sight</span></span></Link>
      <nav aria-label={odia?"ମୁଖ୍ୟ ନାଭିଗେସନ୍":"Main navigation"}>
        <Link href="/calculator">{odia?"ତୁଳନା କରନ୍ତୁ":"Calculator"}</Link>
        <Link href="/methodology">{odia?"ଗଣନା ପଦ୍ଧତି":"Methodology"}</Link>
        <Link href="/saved">{odia?"ସେଭ୍ ଯୋଜନା":"Saved plans"}</Link>
        {supabaseConfig()&&<Link href="/dashboard">{odia?"ମୋ ଆକାଉଣ୍ଟ":"My account"}</Link>}
      </nav>
      <LanguageToggle odia={odia}/>
    </div></header>
    <div id="main-content" tabIndex={-1}>{children}</div>
    <footer className="site-footer"><div className="container footer-row">
      <Link href="/" className="wordmark"><span className="logo"><Sun size={17}/></span><span>SuryaSight</span></Link>
      <p>{odia?"ଓଡ଼ିଶା ପାଇଁ ଛାତ ସୌର ଶକ୍ତି ତୁଳନା।":"Rooftop solar comparison for Odisha."}</p>
      <Link href="/methodology">{odia?"ଅନୁମାନ ଓ ସୀମା":"Assumptions & limits"} <ArrowUpRight size={15} aria-hidden/></Link>
    </div></footer>
  </body></html>;
}
