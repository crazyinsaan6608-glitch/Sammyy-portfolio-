const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const handler = require("../api/send");

const originalFetch = global.fetch;
const originalEnvironment = {
  DISCORD_WEBHOOK_URL: process.env.DISCORD_WEBHOOK_URL,
};

afterEach(() => {
  global.fetch = originalFetch;
  for (const [name, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

function configureEnvironment() {
  process.env.DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/123/test";
}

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
  };
}

test("sends a visitor message without sign-in and marks its name unverified", async () => {
  configureEnvironment();
  let discordContent = "";
  global.fetch = async (_url, options) => {
    discordContent = JSON.parse(options.body).content;
    return new Response(null, { status: 204 });
  };

  const response = createResponse();
  await handler(
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: {
        sender: "Sam",
        message: "Hello",
        recipient: "Sammyy (Samar)",
        reason: "call-back",
        callTime: "evening",
        timeZone: "Asia/Kolkata",
        urgent: true,
      },
    },
    response,
  );

  assert.equal(response.statusCode, 200);
  assert.match(discordContent, /Unverified · Sam/);
  assert.match(discordContent, /\*\*Reason:\*\* Call me back/);
  assert.match(discordContent, /\*\*Preferred call time:\*\* Evening \(Asia\/(Kolkata|Calcutta)\)/);
  assert.match(discordContent, /\*\*Priority:\*\* URGENT/);
  assert.match(discordContent, /\*\*Receipt:\*\* QC-[A-F0-9]{12}/);
  assert.match(response.body.receipt, /^QC-[A-F0-9]{12}$/);
});

test("rejects a missing sender name", async () => {
  configureEnvironment();
  global.fetch = () => assert.fail("Discord should not be called for invalid input");

  const response = createResponse();
  await handler(
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: {
        sender: "  ",
        message: "Hello",
        recipient: "Sammyy (Samar)",
        reason: "call-back",
        callTime: "anytime",
        timeZone: "UTC",
        urgent: false,
      },
    },
    response,
  );

  assert.equal(response.statusCode, 400);
});
