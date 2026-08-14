import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createHandler } from "../src/api.js";
import { issueAccessToken } from "../src/auth.js";
import { MemoryStore } from "../src/store.js";

const secret = "test-secret-that-is-longer-than-32-characters";
const token = (agencyId, roles) => issueAccessToken({ sub: "tester", agencyId, roles }, secret);

async function fixture() {
  const server = http.createServer(createHandler({ store: new MemoryStore(), authSecret: secret }));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { server, request: (path, options = {}) => fetch(`${base}${path}`, options) };
}

test("creates, lists, updates, and audits an inquiry", async t => {
  const { server, request } = await fixture(); t.after(() => server.close());
  const headers = { authorization: `Bearer ${token("agency-a", ["admin", "intake", "compliance"])}`, "content-type": "application/json" };
  const createdRes = await request("/v1/inquiries", { method: "POST", headers, body: JSON.stringify({ firstName: "Test", lastName: "Person", county: "Polk", serviceInterest: "Respite", source: "Website" }) });
  assert.equal(createdRes.status, 201); const created = await createdRes.json();
  const listed = await (await request("/v1/inquiries", { headers })).json(); assert.equal(listed.items.length, 1);
  const updatedRes = await request(`/v1/inquiries/${created.id}`, { method: "PATCH", headers: { ...headers, "if-match": "1" }, body: JSON.stringify({ status: "contacted" }) });
  assert.equal((await updatedRes.json()).version, 2);
  const audit = await (await request("/v1/audit-events", { headers })).json(); assert.equal(audit.items.length, 2);
});

test("prevents cross-agency reads and enforces roles", async t => {
  const { server, request } = await fixture(); t.after(() => server.close());
  const createHeaders = { authorization: `Bearer ${token("agency-a", ["intake"])}`, "content-type": "application/json" };
  const created = await (await request("/v1/inquiries", { method: "POST", headers: createHeaders, body: JSON.stringify({ firstName: "Test", lastName: "Person", county: "Polk", serviceInterest: "Respite", source: "Website" }) })).json();
  const other = { authorization: `Bearer ${token("agency-b", ["admin"])}` };
  assert.equal((await request(`/v1/inquiries/${created.id}`, { headers: other })).status, 404);
  assert.equal((await request("/v1/audit-events", { headers: createHeaders })).status, 403);
});

test("rejects unsupported sensitive fields", async t => {
  const { server, request } = await fixture(); t.after(() => server.close());
  const headers = { authorization: `Bearer ${token("agency-a", ["intake"])}`, "content-type": "application/json" };
  const response = await request("/v1/inquiries", { method: "POST", headers, body: JSON.stringify({ firstName: "Test", lastName: "Person", county: "Polk", serviceInterest: "Respite", source: "Website", diagnosis: "not accepted" }) });
  assert.equal(response.status, 422);
});
