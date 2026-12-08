import { Suspense } from "react";
import { cookies } from "next/headers";
import Calculator from "./calculator";
export const metadata = { title: "Compare solar sizes" };

export default async function Page(){
  const lang = (await cookies()).get("suryasight-language")?.value === "or" ? "or" : "en";
  return <Suspense fallback={<main style={{padding:"5rem 6vw"}}><p>Loading solar comparison…</p></main>}><Calculator initialLanguage={lang} /></Suspense>;
}
