const assert = require("node:assert/strict");
const { test } = require("node:test");
const { handlePrivateStatus } = require("../lib/private-status");

const password = "a-private-passphrase-long-enough";
const environment = {
  STATUS_PAGE_PASSWORD: password,
  DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/private-value",
  VERCEL_GIT_COMMIT_SHA: "deadbeef12345678",
};
const headers = {
  host: "sammyy-call-ten.vercel.app",
  "x-forwarded-proto": "https",
  origin: "https://sammyy-call-ten.vercel.app",
};

function mockFetch(url) {
  const contentTypes = {
    "/": "text/html; charset=utf-8",
    "/app.webmanifest": "application/manifest+json; charset=utf-8",
    "/service-worker.js": "text/javascript; charset=utf-8",
    "/api/qr": "image/svg+xml; charset=utf-8",
  };
  return Promise.resolve(
    new Response(null, {
      status: 200,
      headers: { "content-type": contentTypes[new URL(url).pathname] },
    }),
  );
}

test("keeps live service details behind the private password", async () => {
  const denied = await handlePrivateStatus({
    method: "POST",
    headers,
    body: { password: "wrong-password" },
    address: "private-status-denied-test",
    environment,
    fetchImpl: mockFetch,
  });
  assert.equal(denied.status, 401);
  assert.doesNotMatch(JSON.stringify(denied.body), /deadbeef|private-value/);

  const authorized = await handlePrivateStatus({
    method: "POST",
    headers,
    body: { password },
    address: "private-status-authorized-test",
    environment,
    fetchImpl: mockFetch,
    now: 1_800_000_000_000,
  });
  assert.equal(authorized.status, 200);
  assert.equal(authorized.body.checks.length, 4);
  assert.equal(authorized.body.webhookConfigured, true);
  assert.equal(authorized.body.version, "deadbeef12345678");
  assert.equal(authorized.headers["Cache-Control"], "no-store");
  assert.doesNotMatch(JSON.stringify(authorized.body), /private-value/);
});

test("requires a strong configured password and same-origin requests", async () => {
  const noPassword = await handlePrivateStatus({
    method: "POST",
    headers,
    body: { password },
    environment: { STATUS_PAGE_PASSWORD: "short" },
  });
  assert.equal(noPassword.status, 503);

  const tenCharacterPassword = "aB3dE5gH7j";
  const acceptedPassword = await handlePrivateStatus({
    method: "POST",
    headers,
    body: { password: tenCharacterPassword },
    address: "private-status-ten-character-test",
    environment: { ...environment, STATUS_PAGE_PASSWORD: tenCharacterPassword },
    fetchImpl: mockFetch,
  });
  assert.equal(acceptedPassword.status, 200);

  const crossOrigin = await handlePrivateStatus({
    method: "POST",
    headers: { ...headers, origin: "https://attacker.example" },
    body: { password },
    environment,
  });
  assert.equal(crossOrigin.status, 403);

  const wrongMethod = await handlePrivateStatus({
    method: "GET",
    headers,
    environment,
  });
  assert.equal(wrongMethod.status, 405);
});
