const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const { authenticateSender } = require("../lib/supabase-auth");

const originalFetch = global.fetch;
const originalEnvironment = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
};

afterEach(() => {
  global.fetch = originalFetch;
  for (const [name, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

function configureAuth(fetchImplementation) {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_ANON_KEY = "test-anon-key";
  global.fetch = fetchImplementation;
}

test("rejects an absent access token without contacting Supabase", async () => {
  configureAuth(() => {
    assert.fail("Supabase should not be called without an access token");
  });

  const result = await authenticateSender(undefined, "name");
  assert.equal(result.status, 401);
  assert.equal(result.error, "Sign in before sending a message.");
});

test("uses a verified Google profile instead of a submitted sender name", async () => {
  configureAuth(async (url) => {
    assert.equal(url, "https://example.supabase.co/auth/v1/user");
    return new Response(
      JSON.stringify({
        id: "01234567-89ab-cdef-0123-456789abcdef",
        is_anonymous: false,
        app_metadata: { provider: "google" },
        user_metadata: { user_name: "verified-handle" },
      }),
      { status: 200 },
    );
  });

  const result = await authenticateSender("a-valid-access-token-with-enough-length", "spoofed");
  assert.equal(
    result.sender,
    "Google · verified-handle · 01234567",
  );
});

test("rejects GitHub sign-in when the provider is not supported", async () => {
  configureAuth(async () =>
    new Response(
      JSON.stringify({
        id: "01234567-89ab-cdef-0123-456789abcdef",
        is_anonymous: false,
        app_metadata: { provider: "github" },
        user_metadata: { user_name: "github-user" },
      }),
      { status: 200 },
    ),
  );

  const result = await authenticateSender("a-valid-access-token-with-enough-length", "ignored");
  assert.equal(result.status, 403);
  assert.equal(result.error, "Use Google, Discord, or continue as guest.");
});

test("requires a guest name and marks guest identity as unverified", async () => {
  configureAuth(async () =>
    new Response(
      JSON.stringify({
        id: "fedcba98-7654-3210-fedc-ba9876543210",
        is_anonymous: true,
        app_metadata: {},
        user_metadata: {},
      }),
      { status: 200 },
    ),
  );

  const withoutName = await authenticateSender("a-valid-access-token-with-enough-length", "");
  assert.equal(withoutName.status, 400);

  const withName = await authenticateSender("a-valid-access-token-with-enough-length", "Sam");
  assert.equal(withName.sender, "Guest (unverified) · Sam · fedcba98");
});
