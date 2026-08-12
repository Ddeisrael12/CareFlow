import { createHash } from "node:crypto";
import { RULESET } from "./rules.js";

const get = (value, path) => path.split(".").reduce((current, key) => current?.[key], value);

export function evaluateCompliance(input, now = new Date()) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("evaluation input must be a JSON object");
  const findings = RULESET.rules.flatMap(rule => {
    const actual = get(input, rule.field);
    if (actual === rule.equals) return [];
    return [{ ruleId: rule.id, severity: rule.severity, field: rule.field, expected: rule.equals, actual: actual ?? null, message: rule.message, authorities: rule.authorities }];
  });
  const decision = findings.some(x => x.severity === "block") ? "blocked" : findings.length ? "human_review" : "eligible_for_human_approval";
  const canonical = JSON.stringify({ ruleset: RULESET.version, input });
  return {
    decision,
    isLegalAdvice: false,
    humanApprovalRequired: true,
    evaluatedAt: now.toISOString(),
    ruleset: { id: RULESET.id, version: RULESET.version, jurisdiction: RULESET.jurisdiction, reviewedOn: RULESET.reviewedOn },
    evaluationFingerprint: createHash("sha256").update(canonical).digest("hex"),
    findings,
    authorities: RULESET.authorities.filter(a => findings.some(f => f.authorities.includes(a.id))),
    notice: "Compliance decision-support only. A qualified human must verify current law, contracts, policy, facts, and clinical context before acting."
  };
}
