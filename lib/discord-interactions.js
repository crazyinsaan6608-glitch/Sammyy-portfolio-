const crypto = require("node:crypto");
const { getWebsitePing, getWebsiteStatus, publicSiteUrl } = require("./website-status");

const timestampToleranceMs = 5 * 60 * 1000;
const publicKeyPrefix = Buffer.from("302a300506032b6570032100", "hex");

function normalizeHeaders(headers = {}) {
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );
}

function verifyDiscordSignature(rawBody, headers, publicKey, now = Date.now()) {
  const normalizedHeaders = normalizeHeaders(headers);
  const signature = normalizedHeaders["x-signature-ed25519"];
  const timestamp = normalizedHeaders["x-signature-timestamp"];
  if (
    typeof signature !== "string" ||
    !/^[\da-f]{128}$/i.test(signature) ||
    typeof timestamp !== "string" ||
    !/^\d{1,12}$/.test(timestamp) ||
    typeof publicKey !== "string" ||
    !/^[\da-f]{64}$/i.test(publicKey)
  ) {
    return false;
  }

  const requestTime = Number(timestamp) * 1000;
  if (Math.abs(now - requestTime) > timestampToleranceMs) return false;

  try {
    const key = crypto.createPublicKey({
      key: Buffer.concat([publicKeyPrefix, Buffer.from(publicKey, "hex")]),
      format: "der",
      type: "spki",
    });
    return crypto.verify(
      null,
      Buffer.concat([Buffer.from(timestamp), rawBody]),
      key,
      Buffer.from(signature, "hex"),
    );
  } catch {
    return false;
  }
}

function discordResponse(status, body) {
  return { status, body };
}

async function handleDiscordInteraction({
  method,
  headers = {},
  rawBody,
  environment = process.env,
  fetchImpl = fetch,
  now = Date.now(),
}) {
  if (method !== "POST") {
    return discordResponse(405, { error: "Method not allowed" });
  }

  const applicationId = environment.DISCORD_APPLICATION_ID;
  const publicKey = environment.DISCORD_PUBLIC_KEY;
  if (!applicationId || !publicKey || !/^[\da-f]{64}$/i.test(publicKey)) {
    return discordResponse(503, { error: "Discord integration is not configured." });
  }

  const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody || "");
  if (!verifyDiscordSignature(body, headers, publicKey, now)) {
    return discordResponse(401, { error: "Invalid Discord request signature." });
  }

  let interaction;
  try {
    interaction = JSON.parse(body.toString("utf8"));
  } catch {
    return discordResponse(400, { error: "Invalid interaction payload." });
  }

  if (interaction.application_id !== applicationId) {
    return discordResponse(401, { error: "Unexpected Discord application." });
  }
  if (interaction.type === 1) {
    return discordResponse(200, { type: 1 });
  }
  if (interaction.type !== 2 || interaction.data?.name !== "website") {
    return discordResponse(200, {
      type: 4,
      data: { content: "Use `/website help` to see available commands.", flags: 64 },
    });
  }

  const subcommand = interaction.data.options?.find((option) => option.type === 1)?.name;
  if (subcommand === "status") {
    const result = await getWebsiteStatus(environment, fetchImpl);
    return discordResponse(200, {
      type: 4,
      data: { content: result.content, flags: 64 },
    });
  }
  if (subcommand === "ping") {
    const result = await getWebsitePing(fetchImpl);
    return discordResponse(200, {
      type: 4,
      data: { content: result.content, flags: 64 },
    });
  }
  if (subcommand === "link") {
    return discordResponse(200, {
      type: 4,
      data: { content: `🔗 ${publicSiteUrl}`, flags: 64 },
    });
  }
  if (subcommand === "help") {
    return discordResponse(200, {
      type: 4,
      data: {
        content: [
          "**Quick Call · Commands**",
          "`/website status` — check website, PWA, offline shell, QR, and webhook configuration",
          "`/website ping` — quick availability and response-time check",
          "`/website link` — get the website URL",
          "`/website help` — show this command list",
          "",
          "Replies are private. The webhook check does not send a test message.",
        ].join("\n"),
        flags: 64,
      },
    });
  }

  return discordResponse(200, {
    type: 4,
    data: { content: "Unknown subcommand. Use `/website help`.", flags: 64 },
  });
}

module.exports = { handleDiscordInteraction, verifyDiscordSignature };
