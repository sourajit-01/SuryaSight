import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestBillBenefit, findDeviceScenarios, reportFilename } from '../lib/device-scenarios';
import { estimate, sampleInput } from '../lib/solar';
import type { LocalScenario } from '../lib/planner-insights';

function entry(id:string,title:string,location:string,updatedAt:string,importRate:number): LocalScenario {
  const input = {...sampleInput,location,importRate};
  return {id,title,input,result:estimate(input),createdAt:updatedAt,updatedAt};
}
const first = entry('1','Roof Cuttack','Cuttack','2026-01-01T00:00:00Z',6);
const second = entry('2','Apartment','Khordha','2026-02-01T00:00:00Z',8);

test('device search matches normalized name, location, and system capacity without mutating results', () => {
  const rows = [first,second];
  assert.deepEqual(findDeviceScenarios(rows,'  CUTTACK 3 KW  ','recent').map(r=>r.id), ['1']);
  assert.deepEqual(findDeviceScenarios(rows,'Khordha nonexistent','recent'),[]);
  assert.deepEqual(findDeviceScenarios(rows,'','recent').map(r=>r.id),['2','1']);
  assert.deepEqual(rows.map(r=>r.id),['1','2']);
});

test('device library sorts by name or applicable bill benefit', () => {
  assert.ok(bestBillBenefit(second) > bestBillBenefit(first));
  assert.deepEqual(findDeviceScenarios([first,second],'','benefit').map(r=>r.id),['2','1']);
  assert.deepEqual(findDeviceScenarios([first,second],'','name').map(r=>r.id),['2','1']);
});

test('CSV filenames are local, safe and retain Odia letters', () => {
  assert.equal(reportFilename(' ../Apt. #3.csv '),'suryasight-apt-3-csv.csv');
  assert.equal(reportFilename(' 🥳 '),'suryasight-comparison.csv');
  assert.match(reportFilename('ମୋ ଘର'),/^suryasight-.*ମୋ.*ଘର\.csv$/u);
});
