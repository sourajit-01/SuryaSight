import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { approvedOrigin, csvAnswer, readBody } from "../lib/supabase/http";
import { createScenarioInput, editScenarioInput } from "../lib/supabase/scenarios";
import { sampleInput } from "../lib/solar";

const send = (body: string, headers: Record<string, string> = {}) =>
  new Request("https://example.test/api/scenarios", {
    method: "POST", body, headers: { "content-type": "application/json", ...headers },
  });

test("strict scenario validation rejects client overrides and permits an exact duplicate", () => {
  assert.equal(createScenarioInput.safeParse({ title: "Sample", input: sampleInput }).success, true);
  assert.equal(createScenarioInput.safeParse({ title: "Invalid", input: sampleInput, owner_id: "forged" }).success, false);
  assert.equal(createScenarioInput.safeParse({ title: "Invalid", input: sampleInput, output: { total: 1 } }).success, false);
  assert.equal(createScenarioInput.safeParse({ title: "Copy", duplicateId: "6b9cd44d-55f5-4fb3-9d65-5bd6d2b34fdd" }).success, true);
  assert.equal(editScenarioInput.safeParse({ tariffPresetVersion: "illustrative-1" }).success, false);
});

test("JSON body validation enforces origin, content type and byte cap", async () => {
  const schema = z.object({ title: z.string() });
  assert.equal((await readBody(send('{"title":"A"}'), schema)).data?.title, "A");
  assert.equal((await readBody(send('{"title":"A"}', { origin: "https://elsewhere.test" }), schema)).error?.status, 403);
  assert.equal((await readBody(send("{}", { "content-type": "text/plain" }), schema)).error?.status, 415);
  assert.equal((await readBody(send(JSON.stringify({ title: "x".repeat(25 * 1024) })), schema)).error?.status, 413);
  assert.equal((await readBody(send("bad JSON"), schema)).error?.status, 400);
  assert.equal((await readBody(send('{"title":42}'), schema)).error?.status, 422);
  assert.equal(approvedOrigin(send("{}", { origin: "https://elsewhere.test" })), false);
});

test("owned CSV exports are attachments and never cacheable", async () => {
  const response = csvAnswer("a,b", "suryasight-test.csv");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("content-disposition"), 'attachment; filename="suryasight-test.csv"');
  assert.equal(await response.text(), "a,b");
});
