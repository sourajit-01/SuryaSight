import type { SolarEstimate } from "./solar";

const csvCell = (input: unknown) => {
  let value = String(input ?? "");
  if (typeof input === "string" && /^[\s\uFEFF]*[=+@\-\t\r\n]/.test(value)) value = "'" + value;
  return '"' + value.replace(/"/g,'""') + '"';
};

export function reportCsv(result: SolarEstimate, reportDate = new Date()): string {
  const {input}=result;
  const metadata = [
    ["SuryaSight rooftop solar comparison"],
    ["Report date (UTC)",reportDate.toISOString().slice(0,10)],
    ["Data mode",result.dataMode],
    ["Engine",result.engineVersion],
    ["Tariff preset",result.tariffPresetVersion],
    ["Location label",input.location],
    ["Import (INR/kWh)",input.importRate],
    ["Export (INR/kWh)",input.exportRate],
    ["Assumed self-consumption (%)",input.selfConsumption*100],
    ["Yield factor",result.yieldScale],
    ["Synthetic Jan-Dec yield (kWh/kW)",...result.yieldProfile],
    ["Limitations","Illustrative flat-rate estimate only. Excludes fixed charges, slabs, credit rollover, actual settlement and subsidy eligibility. Monthly consumption does not measure daytime use."],
    [],
    ["System","Capacity (kW)","Upfront (INR)","Annual maintenance (INR)","Annual bill benefit (INR)","Net annual benefit (INR)","Simple payback (years)"],
    ...result.options.map((o,i)=>["Option "+(i+1),o.system.sizeKw,o.system.upfrontCost,o.annual.maintenance,o.annual.billBenefit,o.annual.netBenefit,o.paybackYears ?? "No payback under these assumptions"]),
    [],
    ["System","Capacity (kW)","Month","Household use (kWh)","Generation (kWh)","Home solar use (kWh)","Grid exports (kWh)","Grid imports (kWh)","Avoided purchases (INR)","Export credit (INR)","Bill benefit (INR)"],
    ...result.options.flatMap((o,i)=>o.monthly.map(m=>["Option "+(i+1),o.system.sizeKw,m.month,m.consumption,m.generation,m.homeUse,m.gridExports,m.gridImports,m.avoidedPurchases,m.exportCredit,m.billBenefit])),
  ];
  return metadata.map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";
}
