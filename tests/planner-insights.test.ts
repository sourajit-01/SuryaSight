import {test} from "node:test";
import assert from "node:assert/strict";
import {cashflowProjection,budgetSensitivity,listLocalScenarios,saveLocalScenario,getLocalScenario,deleteLocalScenario,LOCAL_SCENARIOS_KEY} from "../lib/planner-insights";
import {estimate,sampleInput} from "../lib/solar";

const options=[{upfrontCost:100000,netAnnualBenefit:10000},{upfrontCost:50000,netAnnualBenefit:-100}] as const;
test("cashflow starts at installation cost, finds zero crossing and allows negative savings",()=>{
  const result=cashflowProjection(options);
  assert.equal(result.length,26);
  assert.deepEqual(result[0],{year:0,optionA:-100000,optionB:-50000});
  assert.equal(result[10].optionA,0);
  assert.deepEqual(result[25],{year:25,optionA:150000,optionB:-52500});
});
test("budget sensitivity compares fit and changed payback under cost overruns",()=>{
  const result=budgetSensitivity(options,110000);
  assert.equal(result[0].options[0].remainingBudget,10000);
  assert.equal(Math.round(result[2].options[0].remainingBudget),-10000);
  assert.equal(result[2].options[0].paybackYears,12);
  assert.equal(result[0].options[1].paybackYears,null);
});
test("local scenario storage preserves snapshots while editing, and deletes only selected scenario",()=>{
  const data=new Map<string,string>();
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:(key:string)=>data.get(key)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}});
  try {
    data.set(LOCAL_SCENARIOS_KEY,"malformed");assert.deepEqual(listLocalScenarios(),[]);
    const result=estimate(sampleInput);
    const scenario=saveLocalScenario({title:"  Test  ",input:sampleInput,result});
    assert.equal(scenario.title,"Test");
    assert.deepEqual(getLocalScenario(scenario.id)?.result,result);
    const updated=saveLocalScenario({...scenario,title:"Renamed"});
    assert.equal(updated.id,scenario.id);assert.equal(updated.createdAt,scenario.createdAt);
    const second=saveLocalScenario({title:"Second",input:sampleInput,result});
    deleteLocalScenario(scenario.id);
    assert.deepEqual(listLocalScenarios().map(s=>s.id),[second.id]);
    assert.throws(()=>saveLocalScenario({...scenario,title:"Unavailable"}),/no longer/);
  }finally{
    if(descriptor)Object.defineProperty(globalThis,"localStorage",descriptor);
    else Reflect.deleteProperty(globalThis,"localStorage");
  }
});
