const { requestOriginFromHeaders } = require("../lib/share-link");
const { analyticsConfigured, recordPageView } = require("../lib/analytics-store");
const { allowPageView } = require("../lib/page-view-rate-limit");

const maxBodyBytes = 1024;

function reply(response, status, body) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.status(status).json(body);
}

function validPageView(request) {
  let data = request.body;
  if (typeof data === "string" || Buffer.isBuffer(data)) {
    const raw = Buffer.isBuffer(data) ? data.toString("utf8") : data;
    if (Buffer.byteLength(raw) > maxBodyBytes) return false;
    try {
      data = JSON.parse(raw);
    } catch {
      return false;
    }
  } else if (Buffer.byteLength(JSON.stringify(data ?? null)) > maxBodyBytes) {
    return false;
  }
  return (
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    data.eventType === "page_view" &&
    Object.keys(data).length === 1
  );
}

module.exports = async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    reply(response, 405, { error: "Method not allowed." });
    return;
  }
  if (!request.headers["content-type"]?.includes("application/json")) {
    reply(response, 415, { error: "Expected application/json." });
    return;
  }

  const origin = request.headers.origin;
  if (origin && origin !== requestOriginFromHeaders(request.headers)) {
    reply(response, 403, { error: "Request origin not allowed." });
    return;
  }
  if (!validPageView(request)) {
    reply(response, 400, { error: "Invalid analytics event." });
    return;
  }
  const address =
    request.headers["x-real-ip"] ||
    request.headers["x-forwarded-for"]?.split(",")[0].trim() ||
    request.socket?.remoteAddress ||
    "unknown";
  if (!allowPageView(address)) {
    reply(response, 429, { error: "Too many page-view events." });
    return;
  }
  if (!analyticsConfigured()) {
    reply(response, 503, { error: "Analytics storage is not configured." });
    return;
  }

  try {
    await recordPageView();
    reply(response, 202, { recorded: true });
  } catch (error) {
    console.error("Could not record anonymous page view:", error);
    reply(response, 503, { error: "Analytics storage is unavailable." });
  }
};
