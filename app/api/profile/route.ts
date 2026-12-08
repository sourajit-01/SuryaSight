import { z } from "zod";
import { failure, readBody, reply } from "@/lib/supabase/http";
import { requireUser, userIsAdmin } from "@/lib/supabase/server";

const settings = z.strictObject({
  display_name: z.string().trim().max(80).optional(),
  preferred_language: z.enum(["en", "or"]).optional(),
}).refine(x => x.display_name !== undefined || x.preferred_language !== undefined);
function defaults(language: unknown) {
  return { display_name: "", preferred_language: language === "or" ? "or" : "en" };
}

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const [{ data, error }, isAdmin] = await Promise.all([
    auth.supabase.from("profiles").select("display_name,preferred_language").eq("id", auth.user.id).maybeSingle(),
    userIsAdmin(auth.supabase, auth.user.id),
  ]);
  return error ? failure("Settings could not be loaded. Try again.", 503) : reply({ profile: data ?? defaults(auth.user.user_metadata.preferred_language), isAdmin });
}

export async function PATCH(req: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const body = await readBody(req, settings);
  if (body.error) return body.error;
  const id = auth.user.id;
  const read = await auth.supabase.from("profiles").select("id").eq("id", id).maybeSingle();
  if (read.error) return failure("Settings could not be loaded. Try again.", 503);
  const table = auth.supabase.from("profiles");
  const updated = read.data
    ? await table.update(body.data).eq("id", id).select("display_name,preferred_language").single()
    : await table.insert({ ...defaults(auth.user.user_metadata.preferred_language), ...body.data, id }).select("display_name,preferred_language").single();
  if (updated.error) return failure("Settings could not be saved. Try again.", 503);
  return reply({ profile: updated.data, isAdmin: await userIsAdmin(auth.supabase, id) });
}
