import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { emailAllowed } from "../lib/allowlist";

assert.equal(emailAllowed("Chris.Vandomelen@ts-contracting.com", ""), true);
assert.equal(emailAllowed("shane.endicott@ts-contracting.com", ""), true);
assert.equal(emailAllowed("michael.hansen@ts-contracting.com", ""), true);
assert.equal(emailAllowed("someone@gmail.com", ""), false);
assert.equal(emailAllowed("owner@example.com", "Owner@Example.com, other@example.com"), true);
assert.equal(emailAllowed("chris.vandomelen@ts-contracting.com", "Owner@Example.com"), false);

const secret = "test-session-secret";
const payload = Buffer.from(JSON.stringify({ email: "chris.vandomelen@ts-contracting.com", exp: 10 })).toString("base64url");
const signature = createHmac("sha256", secret).update(payload).digest("base64url");
const tampered = createHmac("sha256", secret).update(`${payload}x`).digest("base64url");
assert.notEqual(signature, tampered);

console.log("check-auth ok");
