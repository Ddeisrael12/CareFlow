import test from "node:test";
import assert from "node:assert/strict";
import { issueAccessToken, verifyAccessToken } from "../src/auth.js";

const secret = "test-secret-that-is-longer-than-32-characters";
test("issues and verifies scoped short-lived tokens", () => {
  const token = issueAccessToken({ sub: "user-1", agencyId: "agency-a", roles: ["intake"] }, secret, 1_000_000);
  assert.equal(verifyAccessToken(token, secret, 1_100_000).agencyId, "agency-a");
  assert.throws(() => verifyAccessToken(`${token}x`, secret, 1_100_000), /invalid/);
  assert.throws(() => verifyAccessToken(token, secret, 2_000_000), /expired/);
  const noneHeader = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  assert.throws(() => verifyAccessToken(`${noneHeader}.${token.split(".")[1]}.${token.split(".")[2]}`, secret, 1_100_000), /invalid/);
});
