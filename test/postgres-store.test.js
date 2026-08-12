import test from "node:test";
import assert from "node:assert/strict";
import { PostgresStore } from "../src/postgres-store.js";

function poolFixture(responses = []) {
  const calls = []; let index = 0; let released = false;
  const client = { query: async (text, values) => { calls.push({ text, values }); return responses[index++] ?? { rows: [] }; }, release: () => { released = true; } };
  return { pool: { connect: async () => client, end: async () => {} }, calls, released: () => released };
}

test("sets tenant context and commits inquiry reads", async () => {
  const fixture = poolFixture([{ rows: [] }, { rows: [] }, { rows: [{ id: "00000000-0000-0000-0000-000000000001", agency_id: "a", first_name: "Test", last_name: "Person", county: "Polk", service_interest: "Respite", source: "Web", waiver_status: null, callback_preference: null, status: "new", version: 1, created_at: new Date(0), updated_at: new Date(0) }] }, { rows: [] }]);
  const result = await new PostgresStore(fixture.pool).listInquiries("agency-a");
  assert.equal(result.items.length, 1);
  assert.equal(fixture.calls[0].text, "BEGIN");
  assert.match(fixture.calls[1].text, /set_config/);
  assert.deepEqual(fixture.calls[1].values, ["agency-a"]);
  assert.equal(fixture.calls.at(-1).text, "COMMIT");
  assert.equal(fixture.released(), true);
});

test("rolls back and releases on database errors", async () => {
  const calls = []; let released = false;
  const client = { query: async text => { calls.push(text); if (text.startsWith("SELECT set_config")) throw new Error("db unavailable"); return { rows: [] }; }, release: () => { released = true; } };
  const store = new PostgresStore({ connect: async () => client });
  await assert.rejects(() => store.getInquiry("agency-a", "id"), /db unavailable/);
  assert.ok(calls.includes("ROLLBACK")); assert.equal(released, true);
});
