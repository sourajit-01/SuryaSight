import { NextResponse } from "next/server";
import type { ZodType } from "zod";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: privateHeaders });
export const failure = (error: string, status = 400) => reply({ error }, status);
export const empty = () => new NextResponse(null, { status: 204, headers: privateHeaders });

const maxBody = 24 * 1024;
export async function readBody<T>(req: Request, schema: ZodType<T>): Promise<{ data: T; error?: never } | { error: NextResponse; data?: never }> {
  if (!approvedOrigin(req)) return { error: failure("Request origin not allowed.", 403) };
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return { error: failure("Send a JSON request.", 415) };
  }
  if (Number(req.headers.get("content-length")) > maxBody) return { error: failure("Request is too large.", 413) };
  const reader = req.body?.getReader();
  if (!reader) return { error: failure("Request body is empty.") };
  try {
    let bytes = 0;
    let text = "";
    const decoder = new TextDecoder("utf-8", { fatal: true });
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBody) {
        await reader.cancel();
        return { error: failure("Request is too large.", 413) };
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
    const parsed = schema.safeParse(JSON.parse(text));
    if (!parsed.success) return { error: failure("Check the submitted values and try again.", 422) };
    return { data: parsed.data };
  } catch {
    return { error: failure("The request body is not valid JSON.") };
  } finally { reader.releaseLock(); }
}

export function approvedOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  if (origin === new URL(req.url).origin) return true;
  try {
    return !!process.env.NEXT_PUBLIC_SITE_URL && origin === new URL(process.env.NEXT_PUBLIC_SITE_URL).origin;
  } catch { return false; }
}

export function csvAnswer(csv: string, filename: string) {
  return new Response(csv, { headers: { ...privateHeaders, "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"` } });
}
