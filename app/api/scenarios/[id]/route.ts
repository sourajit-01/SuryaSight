import { approvedOrigin, empty, failure, readBody, reply } from "@/lib/supabase/http";
import { editScenarioInput, readScenarios, scenarioId, scenarioResult, snapshotArgs, writeError } from "@/lib/supabase/scenarios";
import { createSupabaseServiceClient, requireUser } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Context) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  if (!scenarioId.safeParse(id).success) return failure("Scenario not found.", 404);
  const { scenarios, error } = await readScenarios(auth.supabase, id, true);
  if (error) return failure("Scenario could not be loaded. Try again.", 503);
  return scenarios[0] ? reply({ scenario: scenarios[0] }) : failure("Scenario not found.", 404);
}

export async function PATCH(req: Request, ctx: Context) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  if (!scenarioId.safeParse(id).success) return failure("Scenario not found.", 404);
  const body = await readBody(req, editScenarioInput);
  if (body.error) return body.error;
  const service = createSupabaseServiceClient();
  if (!service) return failure("Scenario writes are not configured.", 503);
  const x = body.data;
  let snapshot: Record<string, unknown> = {};
  if (x.input) {
    const result = await scenarioResult(auth.supabase, x.input, x.tariffPresetVersion);
    if (result.error) return result.error;
    snapshot = snapshotArgs(result.result);
  }
  const { data: savedId, error } = await service.rpc("ss_update_scenario", {
    p_owner: auth.user.id, p_id: id, p_title: x.title ?? null, ...snapshot,
  });
  if (error) return writeError(error.message);
  if (!savedId) return failure("Scenario not found.", 404);
  const saved = await readScenarios(auth.supabase, id);
  if (!saved.scenarios[0] || saved.error) return reply({ id, saved: true });
  return reply({ scenario: saved.scenarios[0] });
}

export async function DELETE(req: Request, ctx: Context) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!approvedOrigin(req)) return failure("Request origin not allowed.", 403);
  const { id } = await ctx.params;
  if (!scenarioId.safeParse(id).success) return failure("Scenario not found.", 404);
  const service = createSupabaseServiceClient();
  if (!service) return failure("Scenario writes are not configured.", 503);
  const { data, error } = await service.from("scenarios").delete()
    .eq("id", id).eq("owner_id", auth.user.id).select("id").maybeSingle();
  if (error) return failure("Scenario could not be deleted. Try again.", 503);
  return data ? empty() : failure("Scenario not found.", 404);
}
