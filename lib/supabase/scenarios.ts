import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { estimate, estimateSchema, TARIFF_PRESET_VERSION, type SolarEstimate, type SolarInput } from "@/lib/solar";
import { failure } from "./http";

export const scenarioId = z.uuid();
const title = z.string().trim().min(1).max(120);
const preset = z.string().trim().min(1).max(80);
export const createScenarioInput = z.union([
  z.strictObject({ title, input: estimateSchema, tariffPresetVersion: preset.optional() }),
  z.strictObject({ title, duplicateId: scenarioId }),
]);
export const editScenarioInput = z.strictObject({
  title: title.optional(), input: estimateSchema.optional(), tariffPresetVersion: preset.optional(),
}).refine(x => !!(x.title || x.input) && (!x.tariffPresetVersion || !!x.input));

export type ScenarioVersion = {
  version: number; input: SolarInput; output: SolarEstimate;
  engine_version: string; tariff_preset_version: string; data_mode: string; created_at: string;
};
export type Scenario = {
  id: string; title: string; location_label: string; created_at: string; updated_at: string;
  latest: ScenarioVersion; versions?: ScenarioVersion[];
};

export async function readScenarios(client: SupabaseClient, id: string | null, history = false) {
  const { data, error } = await client.rpc("ss_read_scenarios", { p_id: id, p_history: history });
  const scenarios = (Array.isArray(data) ? data : []) as Scenario[];
  return { scenarios, error };
}

export async function scenarioResult(client: SupabaseClient, input: SolarInput, requestedVersion?: string) {
  const calculated = estimate(input);
  let version = "custom-rates";
  if (!requestedVersion && input.importRate === 6 && input.exportRate === 2.5) version = TARIFF_PRESET_VERSION;
  if (requestedVersion && requestedVersion !== version) {
    const { data, error } = await client.from("tariff_presets").select("import_rate,export_rate")
      .eq("version", requestedVersion).eq("status", "published").maybeSingle();
    if (error) return { result: null, error: failure("Could not verify the tariff preset.", 503) } as const;
    if (!data || Number(data.import_rate) !== input.importRate || Number(data.export_rate) !== input.exportRate) {
      return { result: null, error: failure("The tariff preset does not match these rates.", 422) } as const;
    }
    version = requestedVersion;
  }
  return { result: { ...calculated, tariffPresetVersion: version }, error: null } as const;
}

export function snapshotArgs(result: SolarEstimate) {
  return { p_input: result.input, p_output: result, p_engine: result.engineVersion,
    p_tariff: result.tariffPresetVersion, p_mode: result.dataMode };
}

export function writeError(message: string) {
  if (message === "ss_scenario_limit") return failure("You can save up to 50 scenarios. Delete one to save another.", 409);
  if (message === "ss_version_limit") return failure("This scenario has reached 100 versions. Duplicate it to continue.", 409);
  return failure("The change could not be saved. Please try again.", 503);
}
