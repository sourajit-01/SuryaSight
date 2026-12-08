import { failure, readBody, reply } from "@/lib/supabase/http";
import { createSupabaseServiceClient, requireUser } from "@/lib/supabase/server";
import { createScenarioInput, readScenarios, scenarioResult, snapshotArgs, writeError } from "@/lib/supabase/scenarios";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { scenarios, error } = await readScenarios(auth.supabase, null);
  return error ? failure("Scenarios could not be loaded. Try again.", 503) : reply({ scenarios });
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const body = await readBody(req, createScenarioInput);
  if (body.error) return body.error;
  const service = createSupabaseServiceClient();
  if (!service) return failure("Scenario writes are not configured.", 503);
  const x = body.data;
  let snapshot: Record<string, unknown>;
  if ("duplicateId" in x) {
    snapshot = { p_duplicate_id: x.duplicateId };
  } else {
    const calc = await scenarioResult(auth.supabase, x.input, x.tariffPresetVersion);
    if (calc.error) return calc.error;
    snapshot = snapshotArgs(calc.result);
  }
  const { data: id, error } = await service.rpc("ss_create_scenario", {
    p_owner: auth.user.id, p_title: x.title, ...snapshot,
  });
  if (error) return writeError(error.message);
  if (!id) return failure("Scenario not found.", 404);
  const saved = await readScenarios(auth.supabase, id);
  if (!saved.scenarios[0] || saved.error) return reply({ id, saved: true }, 201);
  return reply({ scenario: saved.scenarios[0] }, 201);
}
