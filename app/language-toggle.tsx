"use client";
import {useRouter} from "next/navigation";
export function LanguageToggle({odia}:{odia:boolean}){
  const router=useRouter();
  function change(){
    const next=odia?"en":"or";
    document.cookie=`suryasight-language=${next}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`;
    try {localStorage.setItem("suryasight:language",next)} catch {/* storage can be unavailable */}
    router.refresh();
  }
  return <button type="button" onClick={change} className="language" aria-label={odia?"Switch to English":"ଓଡ଼ିଆକୁ ବଦଳାନ୍ତୁ"} lang={odia?"en":"or"}>{odia?"EN":"ଓଡ଼ିଆ"}</button>;
}
