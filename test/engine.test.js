import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCompliance } from "../src/engine.js";

const complete = { jurisdiction: "IA", provider: { medicaidEnrolled: true, exclusionChecked: true }, service: { authorizationVerified: true, documentationComplete: true }, privacy: { minimumNecessary: true }, security: { authorizedAccess: true, auditContextPresent: true } };

test("eligible inputs still require human approval", () => {
  const result = evaluateCompliance(complete, new Date("2026-08-12T12:00:00Z"));
  assert.equal(result.decision, "eligible_for_human_approval");
  assert.equal(result.humanApprovalRequired, true);
  assert.deepEqual(result.findings, []);
});

test("missing exclusion screening blocks", () => {
  const result = evaluateCompliance({ ...complete, provider: { ...complete.provider, exclusionChecked: false } });
  assert.equal(result.decision, "blocked");
  assert.ok(result.findings.some(x => x.ruleId === "PROVIDER-EXCLUSIONS"));
});

test("documentation gap routes to human review", () => {
  const result = evaluateCompliance({ ...complete, service: { ...complete.service, documentationComplete: false } });
  assert.equal(result.decision, "human_review");
});

test("does not echo input data", () => {
  const result = evaluateCompliance({ ...complete, subject: { name: "Do not retain" } });
  assert.equal(JSON.stringify(result).includes("Do not retain"), false);
});
