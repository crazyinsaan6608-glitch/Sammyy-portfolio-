const { deliverDiscord } = require("../../lib/discord");
const { createReceiptId, parseMessageRequest } = require("../../lib/message-request");
const { analyticsConfigured, recordDeliveredMessage } = require("../../lib/analytics-store");

const maxBodyBytes = 8192;
const rateLimitWindowMs = 10 * 60 * 1000;
const rateLimitMax = 5;
const requestsByAddress = new Map();

function reply(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
    body: JSON.stringify(body),
  };
}

function checkRateLimit(event) {
  const headers = event.headers || {};
  const address =
    headers["x-nf-client-connection-ip"] ||
    headers["x-forwarded-for"]?.split(",")[0].trim() ||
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

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    const response = reply(405, { error: "Method not allowed" });
    response.headers.Allow = "POST";
    return response;
  }
  const headers = event.headers || {};
  const contentType = headers["content-type"] || headers["Content-Type"] || "";
  if (!contentType.includes("application/json")) {
    return reply(415, { error: "Expected application/json" });
  }

  let rawBody = event.body || "";
  if (event.isBase64Encoded) {
    rawBody = Buffer.from(rawBody, "base64").toString("utf8");
  }
  if (Buffer.byteLength(rawBody) > maxBodyBytes) {
    return reply(413, { error: "Request too large" });
  }

  let data;
  try {
    data = JSON.parse(rawBody);
  } catch {
    return reply(400, { error: "Invalid JSON" });
  }

  if (!checkRateLimit(event)) {
    return reply(429, { error: "Too many messages. Try again later." });
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return reply(400, { error: "Invalid sender, recipient, or message." });
  }

  const requestData = parseMessageRequest(data);
  if (!requestData) {
    return reply(400, { error: "Invalid sender, recipient, or message." });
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
  return reply(200, {
    delivered: result.delivered ? [result.channel] : [],
    failed: result.delivered ? [] : [{ channel: result.channel, reason: result.reason }],
    receipt: result.delivered ? receipt : null,
    analyticsSaved,
  });
};
