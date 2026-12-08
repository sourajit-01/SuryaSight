import assert from "node:assert/strict";
import { test } from "node:test";
import { estimate, estimateSchema, sampleInput, YIELD_PROFILE } from "../lib/solar";
import { reportCsv } from "../lib/solar-report";

test("3 kW reference household matches all six expected values", () => {
  const {options}=estimate(sampleInput);
  const actual=options[1].annual;
  assert.equal(YIELD_PROFILE.reduce((a,b)=>a+b,0),1200);
  assert.deepEqual([actual.generation,actual.homeUse,actual.gridExports,actual.avoidedPurchases,actual.exportCredit,actual.billBenefit],[3600,2160,1440,12960,3600,16560]);
});
test("zero yield and non-positive net benefit have no payback", () => {
  const result=estimate({...sampleInput,yieldScale:0});
  assert.equal(result.options[1].annual.generation,0);
  assert.equal(result.options[1].annual.gridImports,3600);
  assert.equal(result.options[1].paybackYears,null);
});
test("monthly home use is capped and export credit can be zero", () => {
  const result=estimate({...sampleInput,usage:{mode:"monthly",monthlyKwh:Array(12).fill(30)},exportRate:0});
  assert.equal(result.options[1].annual.homeUse,360);
  assert.equal(result.options[1].annual.gridImports,0);
  assert.equal(result.options[1].annual.exportCredit,0);
});
test("reject missing, invalid and non-finite inputs", () => {
  for (const patch of [{importRate:-1},{exportRate:Infinity},{selfConsumption:1.01},{yieldScale:NaN},{location:""},{systems:[]},{usage:{mode:"monthly",monthlyKwh:[2]}},{importRate:undefined}]) {
    assert.equal(estimateSchema.safeParse({...sampleInput,...patch}).success,false);
  }
});
test("retains calculation precision for rounding at presentation", () => {
  const m=estimate({...sampleInput,importRate:6.12345}).options[1].monthly[0];
  assert.equal(m.avoidedPurchases,m.homeUse*6.12345);
});
test("CSV includes 24 rows, fixture metadata and escapes formula-like labels", () => {
  const csv=reportCsv(estimate({...sampleInput,location:"=A1"}),new Date("2025-12-08T00:00:00Z"));
  assert.match(csv,/Synthetic demo/);
  assert.match(csv,/"'\=A1"/);
  assert.equal(csv.split("\r\n").filter(row=>/^"Option [12]","[23]","[A-Z][a-z][a-z]",/.test(row)).length,24);
});

test("estimate API accepts guest demo and reproduces its core result", async () => {
  const {POST}=await import("../app/api/estimate/route");
  const response=await POST(new Request("https://example.test/api/estimate",{method:"POST",body:JSON.stringify(sampleInput)}));
  assert.equal(response.status,200);
  assert.equal(response.headers.get("cache-control"),"no-store");
  const body=await response.json();
  assert.equal(body.options[1].annual.billBenefit,16560);
});

test("estimate API validates negative and oversized guest input", async () => {
  const {POST}=await import("../app/api/estimate/route");
  const invalid=await POST(new Request("https://example.test/api/estimate",{method:"POST",body:JSON.stringify({...sampleInput,exportRate:-1})}));
  assert.equal(invalid.status,422);
  const tooBig=await POST(new Request("https://example.test/api/estimate",{method:"POST",body:JSON.stringify({big:"a".repeat(20000)})}));
  assert.equal(tooBig.status,413);
});
