const crypto = require("node:crypto");
const { requestOriginFromHeaders } = require("./share-link");
const { analyticsConfigured, getAnalytics } = require("./analytics-store");
const { getWebsiteStatus } = require("./website-status");

const minimumPasswordLength = 10;
const maxBodyBytes = 2048;
const rateLimitWindowMs = 10 * 60 * 1000;
const rateLimitMax = 8;
const failuresByAddress = new Map();

function passwordMatches(provided, expected) {
  const providedHash = crypto.createHash("sha256").update(provided).digest();
  const expectedHash = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

function checkRateLimit(address, now) {
  for (const [knownAddress, timestamps] of failuresByAddress) {
    if (timestamps.every((timestamp) => now - timestamp >= rateLimitWindowMs)) {
      failuresByAddress.delete(knownAddress);
    }
  }
  if (failuresByAddress.size >= 1000 && !failuresByAddress.has(address)) {
    failuresByAddress.delete(failuresByAddress.keys().next().value);
  }
  const recent = (failuresByAddress.get(address) || []).filter(
    (timestamp) => now - timestamp < rateLimitWindowMs,
  );
  if (recent.length >= rateLimitMax) {
    failuresByAddress.set(address, recent);
    return false;
  }
  recent.push(now);
  failuresByAddress.set(address, recent);
  return true;
}

function parseBody(body) {
  if (Buffer.isBuffer(body)) {
    if (body.length > maxBodyBytes) return null;
    try {
      return JSON.parse(body.toString("utf8"));
    } catch {
      return null;
    }
  }
  if (typeof body === "string") {
    if (Buffer.byteLength(body) > maxBodyBytes) return null;
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  if (Buffer.byteLength(JSON.stringify(body)) > maxBodyBytes) return null;
  return body;
}

function jsonResponse(status, body) {
  return {
    status,
    body,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  };
}

async function handlePrivateStatus({
  method,
  headers = {},
  body,
  address = "unknown",
  environment = process.env,
  fetchImpl = fetch,
  now = Date.now(),
}) {
  if (method !== "POST") {
    return {
      ...jsonResponse(405, { error: "Method not allowed." }),
      headers: { ...jsonResponse(405, {}).headers, Allow: "POST" },
    };
  }

  const expectedOrigin = requestOriginFromHeaders(headers);
  const providedOrigin = headers.origin;
  if (providedOrigin && providedOrigin !== expectedOrigin) {
    return jsonResponse(403, { error: "Request origin not allowed." });
  }

  const configuredPassword = environment.STATUS_PAGE_PASSWORD;
  if (
    typeof configuredPassword !== "string" ||
    configuredPassword.length < minimumPasswordLength
  ) {
    return jsonResponse(503, { error: "Private status is not configured." });
  }

  const request = parseBody(body);
  if (!request || typeof request.password !== "string" || request.password.length > 256) {
    return jsonResponse(400, { error: "Invalid request." });
  }

  if (!checkRateLimit(address, now)) {
    return jsonResponse(429, { error: "Too many attempts. Try again later." });
  }
  if (!passwordMatches(request.password, configuredPassword)) {
    return jsonResponse(401, { error: "Password did not match." });
  }
  failuresByAddress.delete(address);

  const messageOffset = request.messageOffset ?? 0;
  if (!Number.isInteger(messageOffset) || messageOffset < 0 || messageOffset > 100_000) {
    return jsonResponse(400, { error: "Invalid analytics page offset." });
  }

  const { checks } = await getWebsiteStatus(environment, fetchImpl);
  const analyticsIsConfigured = analyticsConfigured(environment);
  let analytics = null;
  let analyticsError = null;
  if (analyticsIsConfigured) {
    try {
      analytics = await getAnalytics(environment, { fetchImpl, now, messageOffset });
    } catch (error) {
      console.error("Could not load private analytics:", error);
      analyticsError = "Analytics storage is temporarily unavailable.";
    }
  }
  return jsonResponse(200, {
    checks,
    webhookConfigured: Boolean(environment.DISCORD_WEBHOOK_URL),
    version: environment.VERCEL_GIT_COMMIT_SHA || environment.COMMIT_REF || "unknown",
    checkedAt: new Date(now).toISOString(),
    analyticsConfigured: analyticsIsConfigured,
    analyticsAvailable: analytics !== null,
    analytics,
    analyticsError,
  });
}

module.exports = { handlePrivateStatus };
