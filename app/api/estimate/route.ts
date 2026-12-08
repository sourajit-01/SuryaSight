import { NextResponse } from "next/server";
import { estimate, estimateSchema } from "../../../lib/solar";

export async function POST(request: Request) {
  const max = 16384;
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({error:"Enter household and system details."},{status:400});
  const decoder = new TextDecoder();
  let total=0, payload="";
  try {
    for (;;) {
      const chunk=await reader.read();
      if (chunk.done) break;
      const data=chunk.value;
      total+=data.byteLength;
      if (total>max) {
        await reader.cancel();
        return NextResponse.json({error:"Request too large."},{status:413});
      }
      payload+=decoder.decode(data,{stream:true});
    }
    payload+=decoder.decode();
    const validated=estimateSchema.safeParse(JSON.parse(payload));
    if (!validated.success) return NextResponse.json({error:"Please correct the highlighted values.",issues:validated.error.issues.map(i=>({path:i.path,message:i.message}))},{status:422});
    return NextResponse.json(estimate(validated.data),{headers:{"Cache-Control":"no-store"}});
  } catch {
    return NextResponse.json({error:"Invalid request."},{status:400});
  }
}
