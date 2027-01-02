const assert = require("node:assert/strict");
const { test } = require("node:test");
const handler = require("../api/qr");

const shareUrl =
  "https://sammyy-call-ten.vercel.app/?reason=call-back&callTime=evening&urgent=true&lang=en";

function createResponse() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
    },
    send(body) {
      this.body = body;
    },
  };
}

test("returns a same-origin QR as SVG", async () => {
  const response = createResponse();
  await handler(
    {
      method: "GET",
      headers: {
        host: "sammyy-call-ten.vercel.app",
        "x-forwarded-proto": "https",
      },
      query: { data: shareUrl },
    },
    response,
  );

  assert.equal(response.statusCode, 200);
  assert.match(response.headers["Content-Type"], /^image\/svg\+xml/);
  assert.match(response.body, /<svg/);
  assert.equal(response.headers["Cache-Control"], "no-store");
});

test("rejects links that do not match the request origin", async () => {
  const response = createResponse();
  await handler(
    {
      method: "GET",
      headers: {
        host: "sammyy-call-ten.vercel.app",
        "x-forwarded-proto": "https",
      },
      query: { data: shareUrl.replace("sammyy-call-ten.vercel.app", "example.com") },
    },
    response,
  );

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body, { error: "Invalid share link." });
});
