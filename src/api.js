import { randomUUID } from "node:crypto";
import { verifyAccessToken, requireRole } from "./auth.js";
import { evaluateCompliance } from "./engine.js";
import { RULESET } from "./rules.js";

const maxBytes = 64 * 1024;
const allowedInquiryFields = ["firstName", "lastName", "county", "serviceInterest", "source", "waiverStatus", "callbackPreference", "status"];
const statuses = new Set(["new", "contacted", "assessment", "closed"]);

function send(res, status, body, requestId) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-request-id": requestId });
  res.end(JSON.stringify(body));
}

async function body(req) {
  let size = 0; const chunks = [];
  for await (const chunk of req) { size += chunk.length; if (size > maxBytes) throw Object.assign(new Error("request body exceeds 64 KiB"), { status: 413 }); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw Object.assign(new Error("request body must be valid JSON"), { status: 400 }); }
}

function sanitizedInquiry(value, partial = false) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Object.assign(new Error("request body must be an object"), { status: 422 });
  const unknown = Object.keys(value).filter(key => !allowedInquiryFields.includes(key));
  if (unknown.length) throw Object.assign(new Error(`unsupported fields: ${unknown.join(", ")}`), { status: 422 });
  const result = Object.fromEntries(Object.entries(value).filter(([, item]) => typeof item === "string").map(([key, item]) => [key, item.trim()]));
  if (Object.values(result).some(item => item.length > 200)) throw Object.assign(new Error("inquiry fields may not exceed 200 characters"), { status: 422 });
  if (!partial && ["firstName", "lastName", "county", "serviceInterest", "source"].some(key => !result[key])) throw Object.assign(new Error("firstName, lastName, county, serviceInterest, and source are required"), { status: 422 });
  if (result.status && !statuses.has(result.status)) throw Object.assign(new Error("invalid inquiry status"), { status: 422 });
  return result;
}

function authenticate(req, secret) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "") || "";
  try { return verifyAccessToken(token, secret); } catch { throw Object.assign(new Error("unauthorized"), { status: 401 }); }
}

export function createHandler({ store, authSecret }) {
  return async (req, res) => {
    const requestId = req.headers["x-request-id"] || randomUUID();
    try {
      const url = new URL(req.url, "http://localhost");
      if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { status: "ok", ruleset: RULESET.version }, requestId);
      const claims = authenticate(req, authSecret);
      if (req.method === "GET" && url.pathname === "/v1/rules") return send(res, 200, RULESET, requestId);
      if (req.method === "POST" && url.pathname === "/v1/compliance/evaluations") {
        requireRole(claims, ["admin", "compliance", "case_manager"]);
        const result = evaluateCompliance(await body(req));
        await store.audit(claims.agencyId, claims.sub, "compliance.evaluated", "evaluation", result.evaluationFingerprint, { decision: result.decision, ruleIds: result.findings.map(x => x.ruleId) });
        return send(res, 200, result, requestId);
      }
      if (req.method === "GET" && url.pathname === "/v1/inquiries") {
        requireRole(claims, ["admin", "intake", "case_manager", "compliance"]);
        const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "50", 10) || 50));
        return send(res, 200, await store.listInquiries(claims.agencyId, { status: url.searchParams.get("status") || undefined, cursor: url.searchParams.get("cursor") || undefined, limit }), requestId);
      }
      if (req.method === "POST" && url.pathname === "/v1/inquiries") {
        requireRole(claims, ["admin", "intake"]);
        return send(res, 201, await store.createInquiry(claims.agencyId, sanitizedInquiry(await body(req)), claims.sub), requestId);
      }
      const match = url.pathname.match(/^\/v1\/inquiries\/([0-9a-f-]+)$/i);
      if (match && req.method === "GET") {
        requireRole(claims, ["admin", "intake", "case_manager", "compliance"]);
        const found = await store.getInquiry(claims.agencyId, match[1]);
        return found ? send(res, 200, found, requestId) : send(res, 404, { error: "not_found" }, requestId);
      }
      if (match && req.method === "PATCH") {
        requireRole(claims, ["admin", "intake", "case_manager"]);
        const expected = Number.parseInt(req.headers["if-match"] || "", 10);
        if (!Number.isInteger(expected)) throw Object.assign(new Error("If-Match version header is required"), { status: 428 });
        const found = await store.updateInquiry(claims.agencyId, match[1], expected, sanitizedInquiry(await body(req), true), claims.sub);
        return found ? send(res, 200, found, requestId) : send(res, 404, { error: "not_found" }, requestId);
      }
      if (req.method === "GET" && url.pathname === "/v1/audit-events") {
        requireRole(claims, ["admin", "compliance"]);
        return send(res, 200, { items: await store.listAudit(claims.agencyId) }, requestId);
      }
      return send(res, 404, { error: "not_found" }, requestId);
    } catch (error) { return send(res, error.status || 500, { error: error.status ? error.message : "internal_error" }, requestId); }
  };
}
