import { csvAnswer, failure } from "@/lib/supabase/http";
import { readScenarios, scenarioId } from "@/lib/supabase/scenarios";
import { requireUser } from "@/lib/supabase/server";
import { reportCsv } from "@/lib/solar-report";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Context) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  if (!scenarioId.safeParse(id).success) return failure("Scenario not found.", 404);
  const { scenarios, error } = await readScenarios(auth.supabase, id);
  if (error) return failure("The report could not be generated. Try again.", 503);
  if (!scenarios[0]) return failure("Scenario not found.", 404);
  const v = scenarios[0].latest;
  try {
    return csvAnswer(reportCsv(v.output), `suryasight-${id.slice(0, 8)}-v${v.version}.csv`);
  } catch {
    return failure("This saved report format is not supported. Recalculate as a new version to export.", 409);
  }
}
