const { deliverDiscord } = require("../lib/discord");
const { createReceiptId, parseMessageRequest } = require("../lib/message-request");
const { analyticsConfigured, recordDeliveredMessage } = require("../lib/analytics-store");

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

  const requestData = parseMessageRequest(data);
  if (!requestData) {
    reply(response, 400, { error: "Invalid sender, recipient, or message." });
    return;
  }

  const receipt = createReceiptId();
  const result = await deliverDiscord(
    `Unverified · ${requestData.sender}`,
    requestData.message,
    { ...requestData, receipt },
  );
  let analyticsSaved = false;
  if (result.delivered && analyticsConfigured()) {
    try {
      await recordDeliveredMessage(requestData, receipt);
      analyticsSaved = true;
    } catch (error) {
      console.error("Could not save the delivered message to the private dashboard:", error);
    }
  }
  reply(response, 200, {
    delivered: result.delivered ? [result.channel] : [],
    failed: result.delivered ? [] : [{ channel: result.channel, reason: result.reason }],
    receipt: result.delivered ? receipt : null,
    analyticsSaved,
  });
};
