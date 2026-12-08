import { z } from "zod";
import { failure, readBody, reply } from "@/lib/supabase/http";
import { createSupabaseServerClient, createSupabaseServiceClient, requireUser, userIsAdmin } from "@/lib/supabase/server";

const str = (max: number) => z.string().trim().min(1).max(max);
const rate = z.number().min(0).max(100).refine(x => Number(x.toFixed(6)) === x);
const source = z.union([z.literal(""), z.null(), z.string().trim().max(500).refine(value => {
  try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; }
})]).transform(value => value ? new URL(value).href : null);
const draft = z.strictObject({
  label: str(100), region: str(100).optional(), import_rate: rate, export_rate: rate,
  source_url: source.optional(), applicability: str(500), effective_date: z.iso.date(), is_demo: z.boolean().optional(),
});
const draftPatch = draft.partial().extend({ id: z.uuid(), status: z.enum(["draft", "published"]).optional() })
  .refine(x => Object.keys(x).length > 1);
const columns = "id,label,region,import_rate,export_rate,source_url,applicability,effective_date,version,status,is_demo,created_at,published_at";

async function adminClient() {
  const auth = await requireUser();
  if (auth.error) return { service: null, error: auth.error } as const;
  if (!await userIsAdmin(auth.supabase, auth.user.id)) {
    return { service: null, error: failure("Preset management is restricted to administrators.", 403) } as const;
  }
  const service = createSupabaseServiceClient();
  return service ? { service, error: null } as const : { service: null, error: failure("Preset administration is not configured.", 503) } as const;
}

export async function GET(req: Request) {
  if (new URL(req.url).searchParams.get("scope") === "admin") {
    const admin = await adminClient();
    if (admin.error) return admin.error;
    const { data, error } = await admin.service.from("tariff_presets").select(columns).order("created_at", { ascending: false }).limit(100);
    return error ? failure("Presets could not be loaded.", 503) : reply({ presets: data });
  }
  const client = await createSupabaseServerClient();
  if (!client) return reply({ presets: [], configured: false });
  const { data, error } = await client.from("tariff_presets").select(columns).eq("status", "published")
    .order("effective_date", { ascending: false }).limit(100);
  return error ? failure("Presets could not be loaded.", 503) : reply({ presets: data, configured: true });
}

export async function POST(req: Request) {
  const admin = await adminClient();
  if (admin.error) return admin.error;
  const body = await readBody(req, draft);
  if (body.error) return body.error;
  const x = body.data;
  if (x.is_demo === false && !x.source_url) return failure("Add an HTTPS source for a non-demo rate.", 422);
  const { data, error } = await admin.service.from("tariff_presets").insert(x).select(columns).single();
  return error ? failure("The draft could not be created.", 503) : reply({ preset: data }, 201);
}

export async function PATCH(req: Request) {
  const admin = await adminClient();
  if (admin.error) return admin.error;
  const body = await readBody(req, draftPatch);
  if (body.error) return body.error;
  const { id, status, ...changes } = body.data;
  const current = await admin.service.from("tariff_presets").select("id,source_url,is_demo,status").eq("id", id).maybeSingle();
  if (current.error) return failure("The draft could not be loaded.", 503);
  if (!current.data) return failure("Preset not found.", 404);
  if (current.data.status !== "draft") return failure("Published presets cannot be changed. Create a new version.", 409);
  if ((changes.is_demo ?? current.data.is_demo) === false && !(changes.source_url === undefined ? current.data.source_url : changes.source_url)) {
    return failure("Add an HTTPS source for a non-demo rate.", 422);
  }
  const values = { ...changes, ...(status === "published" ? { status, published_at: new Date().toISOString() } : {}) };
  const { data, error } = await admin.service.from("tariff_presets").update(values)
    .eq("id", id).eq("status", "draft").select(columns).maybeSingle();
  if (error) return failure("The preset could not be saved.", 503);
  return data ? reply({ preset: data }) : failure("This draft was already published.", 409);
}
