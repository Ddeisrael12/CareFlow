import { createHmac, timingSafeEqual } from "node:crypto";

const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const sign = (value, secret) => createHmac("sha256", secret).update(value).digest("base64url");

export function issueAccessToken(claims, secret, now = Date.now()) {
  if (secret.length < 32) throw new Error("CAREFLOW_AUTH_SECRET must contain at least 32 characters");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({ ...claims, iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + 900 });
  const unsigned = `${header}.${payload}`;
  return `${unsigned}.${sign(unsigned, secret)}`;
}

export function verifyAccessToken(token, secret, now = Date.now()) {
  if (secret.length < 32) throw new Error("authentication is not configured");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("invalid access token");
  let header;
  try { header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")); }
  catch { throw new Error("invalid access token"); }
  if (header.alg !== "HS256" || header.typ !== "JWT") throw new Error("invalid access token");
  const expected = Buffer.from(sign(`${parts[0]}.${parts[1]}`, secret));
  const actual = Buffer.from(parts[2]);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error("invalid access token");
  let claims;
  try { claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")); }
  catch { throw new Error("invalid access token"); }
  if (!claims.sub || !claims.agencyId || !Array.isArray(claims.roles) || claims.exp <= Math.floor(now / 1000)) throw new Error("expired or incomplete access token");
  return claims;
}

export function requireRole(claims, allowed) {
  if (!claims.roles.some(role => allowed.includes(role))) throw Object.assign(new Error("forbidden"), { status: 403 });
}
