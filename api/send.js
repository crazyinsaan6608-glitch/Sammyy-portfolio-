const { deliverDiscord } = require("../lib/discord");
const { authenticateSender } = require("../lib/supabase-auth");

const maxBodyBytes = 8192;
const rateLimitWindowMs = 10 * 60 * 1000;
const rateLimitMax = 5;
const requestsByAddress = new Map();

function reply(response, status, body) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.status(status).json(body);
}

function checkRateLimit(request) {
  const address =
    request.headers["x-real-ip"] ||
    request.headers["x-forwarded-for"]?.split(",")[0].trim() ||
    request.socket?.remoteAddress ||
    "unknown";
  const now = Date.now();
  const requests = (requestsByAddress.get(address) || []).filter(
    (timestamp) => now - timestamp < rateLimitWindowMs,
  );
  if (requests.length >= rateLimitMax) {
    requestsByAddress.set(address, requests);
    return false;
  }
  requests.push(now);
  requestsByAddress.set(address, requests);
  return true;
}

module.exports = async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    reply(response, 405, { error: "Method not allowed" });
    return;
  }
  if (!request.headers["content-type"]?.includes("application/json")) {
    reply(response, 415, { error: "Expected application/json" });
    return;
  }

  let data = request.body;
  if (typeof data === "string") {
    if (Buffer.byteLength(data) > maxBodyBytes) {
      reply(response, 413, { error: "Request too large" });
      return;
    }
    try {
      data = JSON.parse(data);
    } catch {
      reply(response, 400, { error: "Invalid JSON" });
      return;
    }
  } else if (Buffer.byteLength(JSON.stringify(data ?? null)) > maxBodyBytes) {
    reply(response, 413, { error: "Request too large" });
    return;
  }

  if (!checkRateLimit(request)) {
    reply(response, 429, { error: "Too many messages. Try again later." });
    return;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    reply(response, 400, { error: "Invalid sender, recipient, or message." });
    return;
  }

  const message = typeof data.message === "string" ? data.message.trim() : "";
  if (
    data.recipient !== "Sammyy (Samar)" ||
    (data.sender !== undefined &&
      (typeof data.sender !== "string" || data.sender.trim().length > 60)) ||
    message.length < 1 ||
    message.length > 500
  ) {
    reply(response, 400, { error: "Invalid sender, recipient, or message." });
    return;
  }

  const identity = await authenticateSender(data.accessToken, data.sender);
  if (identity.error) {
    reply(response, identity.status, { error: identity.error });
    return;
  }

  const result = await deliverDiscord(identity.sender, message);
  reply(response, 200, {
    delivered: result.delivered ? [result.channel] : [],
    failed: result.delivered ? [] : [{ channel: result.channel, reason: result.reason }],
  });
};
