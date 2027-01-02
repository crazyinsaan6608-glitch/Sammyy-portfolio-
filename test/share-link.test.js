const assert = require("node:assert/strict");
const { test } = require("node:test");
const { requestOriginFromHeaders, validateShareUrl } = require("../lib/share-link");

const origin = "https://sammyy-call-ten.vercel.app";
const validUrl =
  `${origin}/?reason=call-back&callTime=evening&urgent=true&lang=hi`;

test("accepts only same-origin links with supported prefill values", () => {
  assert.equal(validateShareUrl(validUrl, origin), validUrl);
  assert.equal(validateShareUrl(validUrl.replace(origin, "https://example.com"), origin), null);
  assert.equal(validateShareUrl(`${validUrl}&message=private`, origin), null);
  assert.equal(validateShareUrl(`${validUrl}&reason=other`, origin), null);
  assert.equal(validateShareUrl(`${origin}/api/send?data=anything`, origin), null);
});

test("derives request origins from forwarded and local headers", () => {
  assert.equal(
    requestOriginFromHeaders({
      "x-forwarded-host": "sammyy-call-ten.vercel.app",
      "x-forwarded-proto": "https",
    }),
    origin,
  );
  assert.equal(requestOriginFromHeaders({ host: "localhost:4174" }), "http://localhost:4174");
  assert.equal(requestOriginFromHeaders({ host: "example.com", "x-forwarded-proto": "file" }), null);
});
