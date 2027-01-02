const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const handler = require("../api/analytics");

const originalFetch = global.fetch;
const originalEnvironment = {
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

function response() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
    },
  };
}

test("records only same-origin anonymous page-load events", async () => {
  process.env.SUPABASE_URL = "https://voxrtxpjufjkyzpkhyal.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
  let inserted;
  global.fetch = async (_url, options) => {
    inserted = JSON.parse(options.body);
    return new Response(null, { status: 201 });
  };

  const result = response();
  await handler(
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "sammyy-call-ten.vercel.app",
        "x-forwarded-proto": "https",
        origin: "https://sammyy-call-ten.vercel.app",
        "x-real-ip": "analytics-test-ip",
      },
      body: { eventType: "page_view" },
    },
    result,
  );

  assert.equal(result.statusCode, 202);
  assert.deepEqual(inserted, { event_type: "page_view" });
  assert.equal(Object.hasOwn(inserted, "ip"), false);
});

test("rejects extra visitor data and cross-origin analytics requests", async () => {
  process.env.SUPABASE_URL = "https://voxrtxpjufjkyzpkhyal.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
  global.fetch = () => assert.fail("Invalid view events must not be stored");
  const headers = {
    "content-type": "application/json",
    host: "sammyy-call-ten.vercel.app",
    "x-forwarded-proto": "https",
    "x-real-ip": "analytics-invalid-test",
  };

  const extraData = response();
  await handler(
    { method: "POST", headers, body: { eventType: "page_view", sender: "visitor" } },
    extraData,
  );
  assert.equal(extraData.statusCode, 400);

  const crossOrigin = response();
  await handler(
    {
      method: "POST",
      headers: { ...headers, origin: "https://other.example" },
      body: { eventType: "page_view" },
    },
    crossOrigin,
  );
  assert.equal(crossOrigin.statusCode, 403);
});
