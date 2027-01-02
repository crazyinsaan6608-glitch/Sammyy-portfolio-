const allowedParameters = new Set(["reason", "callTime", "urgent", "lang"]);
const allowedReasons = new Set(["call-back", "checking-in", "catch-up", "other"]);
const allowedCallTimes = new Set(["anytime", "morning", "afternoon", "evening"]);

function requestOriginFromHeaders(headers = {}) {
  const firstHeader = (value) =>
    typeof value === "string" ? value.split(",")[0].trim() : "";
  const host = firstHeader(headers["x-forwarded-host"]) || firstHeader(headers.host);
  if (!host) return null;

  const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  const protocol = firstHeader(headers["x-forwarded-proto"]) || (isLocalHost ? "http" : "https");
  if (!["http", "https"].includes(protocol)) return null;

  try {
    return new URL(`${protocol}://${host}`).origin;
  } catch {
    return null;
  }
}

function validateShareUrl(value, expectedOrigin) {
  if (typeof value !== "string" || value.length > 512 || !expectedOrigin) return null;

  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (
    url.origin !== expectedOrigin ||
    url.pathname !== "/" ||
    url.hash ||
    url.username ||
    url.password
  ) {
    return null;
  }

  const parameters = [...url.searchParams.keys()];
  if (
    parameters.length !== allowedParameters.size ||
    parameters.some((parameter) => !allowedParameters.has(parameter)) ||
    [...allowedParameters].some((parameter) => url.searchParams.getAll(parameter).length !== 1)
  ) {
    return null;
  }

  if (
    !allowedReasons.has(url.searchParams.get("reason")) ||
    !allowedCallTimes.has(url.searchParams.get("callTime")) ||
    !["true", "false"].includes(url.searchParams.get("urgent")) ||
    !["en", "hi"].includes(url.searchParams.get("lang"))
  ) {
    return null;
  }

  return url.toString();
}

module.exports = { requestOriginFromHeaders, validateShareUrl };
