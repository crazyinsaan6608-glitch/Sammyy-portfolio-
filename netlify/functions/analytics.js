const { requestOriginFromHeaders } = require("../../lib/share-link");
const { analyticsConfigured, recordPageView } = require("../../lib/analytics-store");
const { allowPageView } = require("../../lib/page-view-rate-limit");

const maxBodyBytes = 1024;

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { Allow: "POST", "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Method not allowed." }),
    };
  }
  const origin = event.headers.origin || event.headers.Origin;
  if (origin && origin !== requestOriginFromHeaders(event.headers)) {
    return {
      statusCode: 403,
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Request origin not allowed." }),
    };
  }

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64")
    : Buffer.from(event.body || "");
  if (rawBody.length > maxBodyBytes) {
    return {
      statusCode: 413,
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Invalid analytics event." }),
    };
  }

  let data;
  try {
    data = JSON.parse(rawBody.toString("utf8"));
  } catch {
    data = null;
  }
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    data.eventType !== "page_view" ||
    Object.keys(data).length !== 1
  ) {
    return {
      statusCode: 400,
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Invalid analytics event." }),
    };
  }

  const address =
    event.headers["x-nf-client-connection-ip"] ||
    event.headers["x-forwarded-for"]?.split(",")[0].trim() ||
    "unknown";
  if (!allowPageView(address)) {
    return {
      statusCode: 429,
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Too many page-view events." }),
    };
  }

  if (!analyticsConfigured()) {
    return {
      statusCode: 503,
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Analytics storage is not configured." }),
    };
  }

  try {
    await recordPageView();
    return {
      statusCode: 202,
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ recorded: true }),
    };
  } catch (error) {
    console.error("Could not record anonymous page view:", error);
    return {
      statusCode: 503,
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Analytics storage is unavailable." }),
    };
  }
};
