const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const handler = require("../api/send");

const originalFetch = global.fetch;
const originalEnvironment = {
  DISCORD_WEBHOOK_URL: process.env.DISCORD_WEBHOOK_URL,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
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
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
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

async function readDiscordPayload(formData) {
  assert.ok(formData instanceof FormData);
  return JSON.parse(formData.get("payload_json"));
}

test("sends a visitor message without sign-in and marks its name unverified", async () => {
  configureEnvironment();
  let discordPayload;
  let posterFile;
  global.fetch = async (_url, options) => {
    discordPayload = await readDiscordPayload(options.body);
    posterFile = options.body.get("files[0]");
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
  assert.deepEqual(embed.image, { url: "attachment://quick-call-poster.png" });
  assert.deepEqual(embed.fields.slice(0, 3), [
    { name: "Message", value: "Hello", inline: false },
    { name: "From", value: "Unverified · Sam", inline: true },
    { name: "Priority", value: "URGENT", inline: true },
  ]);
  assert.match(embed.fields[3].value, /^Evening \(Asia\/(Kolkata|Calcutta)\)$/);
  assert.match(embed.fields[4].value, /^QC-[A-F0-9]{12}$/);
  assert.equal(embed.footer.text, "Quick Call · Sender name is unverified");
  assert.match(response.body.receipt, /^QC-[A-F0-9]{12}$/);
  assert.equal(posterFile.name, "quick-call-poster.png");
  assert.equal(posterFile.type, "image/png");
  const image = Buffer.from(await posterFile.arrayBuffer());
  assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(response.body.analyticsSaved, false);
});

test("uses the calm card color for non-urgent messages", async () => {
  configureEnvironment();
  let discordPayload;
  global.fetch = async (_url, options) => {
    discordPayload = await readDiscordPayload(options.body);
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
  assert.equal(discordPayload.embeds[0].fields[2].value, "Normal");
});

test("saves full message details to private analytics only after Discord accepts it", async () => {
  process.env.DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/123/test";
  process.env.SUPABASE_URL = "https://voxrtxpjufjkyzpkhyal.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
  const calls = [];
  let storedEvent;
  global.fetch = async (url, options) => {
    if (new URL(url).hostname === "discord.com") {
      calls.push("discord");
      return new Response(null, { status: 204 });
    }
    calls.push("analytics");
    storedEvent = JSON.parse(options.body);
    return new Response(null, { status: 201 });
  };

  const response = createResponse();
  await handler(
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "analytics-send-test" },
      body: {
        sender: "Sam",
        message: "Call me after work.",
        recipient: "Sammyy (Samar)",
        reason: "call-back",
        callTime: "evening",
        timeZone: "Asia/Kolkata",
        urgent: true,
      },
    },
    response,
  );

  assert.deepEqual(calls, ["discord", "analytics"]);
  assert.equal(response.body.analyticsSaved, true);
  assert.equal(storedEvent.event_type, "message_sent");
  assert.equal(storedEvent.sender, "Sam");
  assert.equal(storedEvent.message, "Call me after work.");
  assert.equal(storedEvent.urgent, true);
  assert.equal(storedEvent.receipt, response.body.receipt);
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
