import { z } from "zod";

export const ENGINE_VERSION = "flat-rate-1.0";
export const TARIFF_PRESET_VERSION = "illustrative-1";
export const DATA_MODE = "Synthetic demo";
export const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export const YIELD_PROFILE = [98,105,128,135,133,101,78,75,85,91,89,82];
export const districts = ["Angul","Balangir","Balasore","Bargarh","Bhadrak","Boudh","Cuttack","Deogarh","Dhenkanal","Gajapati","Ganjam","Jagatsinghpur","Jajpur","Jharsuguda","Kalahandi","Kandhamal","Kendrapara","Kendujhar","Khordha","Koraput","Malkangiri","Mayurbhanj","Nabarangpur","Nayagarh","Nuapada","Puri","Rayagada","Sambalpur","Subarnapur","Sundargarh"];

const number = (max: number) => z.number().finite().min(0).max(max);
const usage = number(100000);
const system = z.object({sizeKw:number(100),upfrontCost:number(100000000),annualMaintenance:number(10000000)});
export const estimateSchema = z.object({
  location: z.string().trim().min(1).max(100),
  usage: z.discriminatedUnion("mode", [
    z.object({mode:z.literal("typical"),monthlyKwh:usage}),
    z.object({mode:z.literal("monthly"),monthlyKwh:z.array(usage).length(12)})
  ]),
  systems: z.tuple([system,system]),
  importRate: number(100),
  exportRate: number(100),
  selfConsumption: number(1),
  yieldScale: number(2).optional(),
});
export type SolarInput = z.infer<typeof estimateSchema>;
export const sampleInput: SolarInput = {
  location:"Khordha", usage:{mode:"typical",monthlyKwh:300},
  systems:[{sizeKw:2,upfrontCost:110000,annualMaintenance:1200},{sizeKw:3,upfrontCost:155000,annualMaintenance:1600}],
  importRate:6,exportRate:2.5,selfConsumption:.6,yieldScale:1,
};

function estimateOption(input: SolarInput, system: SolarInput["systems"][number], scale: number) {
  const monthly = MONTHS.map((month,index) => {
    const consumption = input.usage.mode==="typical" ? input.usage.monthlyKwh : input.usage.monthlyKwh[index];
    const generation = system.sizeKw * YIELD_PROFILE[index] * scale;
    const homeUse = Math.min(consumption, generation * input.selfConsumption);
    const gridExports = generation - homeUse;
    const gridImports = consumption - homeUse;
    const avoidedPurchases = homeUse * input.importRate;
    const exportCredit = gridExports * input.exportRate;
    return {month,consumption,generation,homeUse,gridExports,gridImports,avoidedPurchases,exportCredit,billBenefit:avoidedPurchases+exportCredit};
  });
  const totals = monthly.reduce((a,m) => ({
    consumption:a.consumption+m.consumption,generation:a.generation+m.generation,homeUse:a.homeUse+m.homeUse,
    gridExports:a.gridExports+m.gridExports,gridImports:a.gridImports+m.gridImports,
    avoidedPurchases:a.avoidedPurchases+m.avoidedPurchases,exportCredit:a.exportCredit+m.exportCredit,billBenefit:a.billBenefit+m.billBenefit,
  }), {consumption:0,generation:0,homeUse:0,gridExports:0,gridImports:0,avoidedPurchases:0,exportCredit:0,billBenefit:0});
  // Linear rates allow annual exports and bill benefits to be derived from
  // conserved totals, without rounding any individual month.
  const gridExports=totals.generation-totals.homeUse;
  const gridImports=totals.consumption-totals.homeUse;
  const avoidedPurchases=totals.homeUse*input.importRate;
  const exportCredit=gridExports*input.exportRate;
  const billBenefit=avoidedPurchases+exportCredit;
  const annual = {...totals,gridExports,gridImports,avoidedPurchases,exportCredit,billBenefit,maintenance:system.annualMaintenance,netBenefit:billBenefit-system.annualMaintenance};
  return {system,monthly,annual,paybackYears:annual.netBenefit > 0 ? system.upfrontCost / annual.netBenefit : null};
}

export function estimate(raw: SolarInput) {
  const input = estimateSchema.parse(raw);
  const scale = input.yieldScale ?? 1;
  const options = [estimateOption(input,input.systems[0],scale),estimateOption(input,input.systems[1],scale)] as const;
  const sensitivity = ([["Low",.8],["Typical",1],["High",1.2]] as const).map(([label,multiplier])=>({
    label,multiplier, billBenefits:input.systems.map(s=>estimateOption(input,s,scale*multiplier).annual.billBenefit),
  }));
  return {input,options,sensitivity,engineVersion:ENGINE_VERSION,tariffPresetVersion:input.importRate===sampleInput.importRate&&input.exportRate===sampleInput.exportRate?TARIFF_PRESET_VERSION:"custom-rates",dataMode:DATA_MODE,yieldProfile:YIELD_PROFILE,yieldScale:scale};
}
export type SolarEstimate = ReturnType<typeof estimate>;
