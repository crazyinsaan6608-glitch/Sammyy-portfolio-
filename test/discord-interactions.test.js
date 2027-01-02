const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { test } = require("node:test");
const {
  handleDiscordInteraction,
  verifyDiscordSignature,
} = require("../lib/discord-interactions");

const { privateKey, publicKey: exportedPublicKey } = crypto.generateKeyPairSync("ed25519");
const publicKey = exportedPublicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("hex");
const applicationId = "123456789012345678";
const environment = {
  DISCORD_APPLICATION_ID: applicationId,
  DISCORD_PUBLIC_KEY: publicKey,
  DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/private",
  VERCEL_GIT_COMMIT_SHA: "deadbeef12345678",
};

function signPayload(payload, timestamp = String(Math.floor(Date.now() / 1000))) {
  const rawBody = Buffer.from(JSON.stringify(payload));
  const signature = crypto
    .sign(null, Buffer.concat([Buffer.from(timestamp), rawBody]), privateKey)
    .toString("hex");
  return {
    rawBody,
    timestamp,
    headers: {
      "x-signature-ed25519": signature,
      "x-signature-timestamp": timestamp,
    },
  };
}

function statusFetch(url) {
  const pathname = new URL(url).pathname;
  const contentTypes = {
    "/": "text/html; charset=utf-8",
    "/app.webmanifest": "application/manifest+json; charset=utf-8",
    "/service-worker.js": "text/javascript; charset=utf-8",
    "/api/qr": "image/svg+xml; charset=utf-8",
  };
  return Promise.resolve(
    new Response(null, {
      status: 200,
      headers: { "content-type": contentTypes[pathname] },
    }),
  );
}

test("accepts Discord PING only with a valid fresh signature", async () => {
  const request = signPayload({ application_id: applicationId, type: 1 });
  const response = await handleDiscordInteraction({
    method: "POST",
    ...request,
    environment,
  });
  assert.deepEqual(response, { status: 200, body: { type: 1 } });
});

test("returns detailed website health for /website status", async () => {
  const request = signPayload({
    application_id: applicationId,
    type: 2,
    data: { name: "website", options: [{ type: 1, name: "status" }] },
  });
  const response = await handleDiscordInteraction({
    method: "POST",
    ...request,
    environment,
    fetchImpl: statusFetch,
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.type, 4);
  assert.equal(response.body.data.flags, 64);
  assert.match(response.body.data.content, /Website: OK/);
  assert.match(response.body.data.content, /PWA manifest: OK/);
  assert.match(response.body.data.content, /Offline app shell: OK/);
  assert.match(response.body.data.content, /QR generator: OK/);
  assert.match(response.body.data.content, /webhook configured \(not test-sent\)/);
  assert.match(response.body.data.content, /Version: deadbee/);
  assert.doesNotMatch(response.body.data.content, /private/);
});

test("provides private ping, link, and help commands", async () => {
  const invoke = async (subcommand, fetchImpl = statusFetch) => {
    const request = signPayload({
      application_id: applicationId,
      type: 2,
      data: { name: "website", options: [{ type: 1, name: subcommand }] },
    });
    return handleDiscordInteraction({
      method: "POST",
      ...request,
      environment,
      fetchImpl,
    });
  };

  const ping = await invoke("ping");
  assert.equal(ping.body.data.flags, 64);
  assert.match(ping.body.data.content, /Quick Call is up/);
  assert.match(ping.body.data.content, /ms/);

  const link = await invoke("link");
  assert.equal(link.body.data.content, "🔗 https://sammyy-call-ten.vercel.app");

  const help = await invoke("help");
  assert.equal(help.body.data.flags, 64);
  assert.match(help.body.data.content, /`\/website status`/);
  assert.match(help.body.data.content, /`\/website ping`/);
  assert.match(help.body.data.content, /`\/website link`/);
});

test("rejects altered, expired, and wrong-application requests", async () => {
  const request = signPayload({ application_id: applicationId, type: 1 });
  const altered = await handleDiscordInteraction({
    method: "POST",
    ...request,
    rawBody: Buffer.from(`${request.rawBody.toString()} `),
    environment,
  });
  assert.equal(altered.status, 401);

  const expiredTimestamp = String(Math.floor(Date.now() / 1000) - 600);
  const expired = signPayload({ application_id: applicationId, type: 1 }, expiredTimestamp);
  assert.equal(
    verifyDiscordSignature(expired.rawBody, expired.headers, publicKey),
    false,
  );

  const wrongApplication = signPayload({ application_id: "999", type: 1 });
  const rejectedApplication = await handleDiscordInteraction({
    method: "POST",
    ...wrongApplication,
    environment,
  });
  assert.equal(rejectedApplication.status, 401);
});
