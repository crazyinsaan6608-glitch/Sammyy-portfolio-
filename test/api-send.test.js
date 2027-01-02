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
  let discordPayload;
  global.fetch = async (_url, options) => {
    discordPayload = JSON.parse(options.body);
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
  assert.match(discordPayload.content, /New message for Sammyy/);
  assert.deepEqual(discordPayload.allowed_mentions, {
    parse: [],
    users: ["1294966910986883093"],
  });
  const [embed] = discordPayload.embeds;
  assert.equal(embed.color, 0xc4472a);
  assert.equal(embed.title, "Urgent · Call me back");
  assert.equal(embed.description, "Hello");
  assert.deepEqual(embed.fields.slice(0, 2), [
    { name: "From", value: "Unverified · Sam", inline: true },
    { name: "Priority", value: "URGENT", inline: true },
  ]);
  assert.match(embed.fields[2].value, /^Evening \(Asia\/(Kolkata|Calcutta)\)$/);
  assert.match(embed.fields[3].value, /^QC-[A-F0-9]{12}$/);
  assert.equal(embed.footer.text, "Quick Call · Sender name is unverified");
  assert.match(response.body.receipt, /^QC-[A-F0-9]{12}$/);
});

test("uses the calm card color for non-urgent messages", async () => {
  configureEnvironment();
  let discordPayload;
  global.fetch = async (_url, options) => {
    discordPayload = JSON.parse(options.body);
    return new Response(null, { status: 204 });
  };

  const response = createResponse();
  await handler(
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "nonurgent-test" },
      body: {
        sender: "Sam",
        message: "Hello",
        recipient: "Sammyy (Samar)",
        reason: "checking-in",
        callTime: "anytime",
        timeZone: "UTC",
        urgent: false,
      },
    },
    response,
  );

  assert.equal(response.statusCode, 200);
  assert.equal(discordPayload.embeds[0].color, 0xc9a84c);
  assert.equal(discordPayload.embeds[0].fields[1].value, "Normal");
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
