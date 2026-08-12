import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { evaluateCompliance } from "./engine.js";
import { RULESET } from "./rules.js";

const port = Number.parseInt(process.env.PORT || "8787", 10);
const apiKey = process.env.CAREFLOW_AGENT_API_KEY || "";
const maxBytes = 64 * 1024;

function json(res, status, body) {
  const encoded = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(encoded);
}

function authorized(req) {
  if (apiKey.length < 32) return false;
  const supplied = req.headers.authorization?.replace(/^Bearer\s+/i, "") || "";
  const left = Buffer.from(supplied); const right = Buffer.from(apiKey);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function readJson(req) {
  let bytes = 0; const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw Object.assign(new Error("request body exceeds 64 KiB"), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("request body must be valid JSON"), { status: 400 }); }
}

export function createServer() {
  return http.createServer(async (req, res) => {
    res.setHeader("x-request-id", req.headers["x-request-id"] || crypto.randomUUID());
    if (req.method === "GET" && req.url === "/health") return json(res, 200, { status: "ok", ruleset: RULESET.version });
    if (!authorized(req)) return json(res, 401, { error: "unauthorized" });
    if (req.method === "GET" && req.url === "/v1/rules") return json(res, 200, RULESET);
    if (req.method === "POST" && req.url === "/v1/evaluations") {
      try { return json(res, 200, evaluateCompliance(await readJson(req))); }
      catch (error) { return json(res, error.status || 422, { error: error.message }); }
    }
    return json(res, 404, { error: "not_found" });
  });
}

if (process.argv[1] && import.meta.url === new URL(`file:///${process.argv[1].replaceAll("\\", "/")}`).href) {
  if (apiKey.length < 32) { console.error("CAREFLOW_AGENT_API_KEY must contain at least 32 characters"); process.exit(1); }
  createServer().listen(port, "127.0.0.1", () => console.log(`CareFlow compliance agent listening on 127.0.0.1:${port}`));
}
