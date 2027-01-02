const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const handler = require("../api/send");

const originalFetch = global.fetch;
const originalEnvironment = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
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
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_ANON_KEY = "test-anon-key";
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

test("does not deliver to Discord without a verified Supabase session", async () => {
  configureEnvironment();
  let discordRequests = 0;
  global.fetch = async (url) => {
    if (String(url).includes("discord.com")) discordRequests += 1;
    return new Response("{}", { status: 401 });
  };

  const response = createResponse();
  await handler(
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: {
        sender: "unverified",
        message: "Hello",
        recipient: "Sammyy (Samar)",
      },
    },
    response,
  );

  assert.equal(response.statusCode, 401);
  assert.equal(discordRequests, 0);
});

test("sends a server-derived identity to Discord after token verification", async () => {
  configureEnvironment();
  let discordContent = "";
  global.fetch = async (url, options) => {
    if (String(url).includes("/auth/v1/user")) {
      assert.equal(options.headers.Authorization, "Bearer a-valid-access-token-with-enough-length");
      return new Response(
        JSON.stringify({
          id: "01234567-89ab-cdef-0123-456789abcdef",
          is_anonymous: false,
          app_metadata: { provider: "google" },
          user_metadata: { name: "Verified Person" },
        }),
        { status: 200 },
      );
    }

    discordContent = JSON.parse(options.body).content;
    return new Response(null, { status: 204 });
  };

  const response = createResponse();
  await handler(
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: {
        sender: "spoofed name",
        accessToken: "a-valid-access-token-with-enough-length",
        message: "Hello",
        recipient: "Sammyy (Samar)",
      },
    },
    response,
  );

  assert.equal(response.statusCode, 200);
  assert.match(discordContent, /Google · Verified Person · 01234567/);
  assert.doesNotMatch(discordContent, /spoofed name/);
});
