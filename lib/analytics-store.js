const retentionMs = 30 * 24 * 60 * 60 * 1000;
const pageSize = 100;
const existingSupabaseUrl = "https://voxrtxpjufjkyzpkhyal.supabase.co";

function getSupabaseConfig(environment = process.env) {
  const baseUrl = environment.SUPABASE_URL || existingSupabaseUrl;
  const serviceRoleKey = environment.SUPABASE_SERVICE_ROLE_KEY;
  if (typeof baseUrl !== "string" || typeof serviceRoleKey !== "string" || !serviceRoleKey) {
    return null;
  }

  try {
    const url = new URL(baseUrl);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co")) return null;
    return {
      restUrl: new URL("/rest/v1/quick_call_events", url).toString(),
      serviceRoleKey,
    };
  } catch {
    return null;
  }
}

function analyticsConfigured(environment = process.env) {
  return getSupabaseConfig(environment) !== null;
}

async function supabaseRequest(config, fetchImpl, url, options = {}) {
  const response = await fetchImpl(url, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      ...(options.headers || {}),
    },
  });
  if (!response.ok) {
    throw new Error(`Analytics database returned HTTP ${response.status}`);
  }
  return response;
}

async function insertEvent(event, environment = process.env, fetchImpl = fetch) {
  const config = getSupabaseConfig(environment);
  if (!config) throw new Error("Analytics database is not configured.");

  await supabaseRequest(config, fetchImpl, config.restUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(event),
  });
}

async function recordPageView(environment = process.env, fetchImpl = fetch) {
  return insertEvent({ event_type: "page_view" }, environment, fetchImpl);
}

async function recordDeliveredMessage(requestData, receipt, environment = process.env, fetchImpl = fetch) {
  return insertEvent(
    {
      event_type: "message_sent",
      sender: requestData.sender,
      message: requestData.message,
      reason: requestData.reason,
      call_time: requestData.callTime,
      time_zone: requestData.timeZone,
      urgent: requestData.urgent,
      receipt,
    },
    environment,
    fetchImpl,
  );
}

function countFromRange(value) {
  const match = typeof value === "string" ? value.match(/\/(\d+)$/) : null;
  if (!match) throw new Error("Analytics database did not return an exact record count.");
  return Number(match[1]);
}

async function getCount(config, fetchImpl, eventType, startTime, now) {
  const url = new URL(config.restUrl);
  url.searchParams.set("select", "id");
  url.searchParams.set("event_type", `eq.${eventType}`);
  url.searchParams.set(
    "and",
    `(created_at.gte.${startTime.toISOString()},created_at.lte.${new Date(now).toISOString()})`,
  );
  const response = await supabaseRequest(config, fetchImpl, url, {
    method: "HEAD",
    headers: { Prefer: "count=exact", Range: "0-0" },
  });
  return countFromRange(response.headers.get("content-range"));
}

async function getAnalytics(
  environment = process.env,
  { fetchImpl = fetch, now = Date.now(), messageOffset = 0 } = {},
) {
  const config = getSupabaseConfig(environment);
  if (!config) return null;
  if (!Number.isInteger(messageOffset) || messageOffset < 0 || messageOffset > 100_000) {
    throw new Error("Invalid analytics page offset.");
  }

  const recentStart = new Date(now - retentionMs);
  const todayStart = new Date(now);
  todayStart.setUTCHours(0, 0, 0, 0);
  const messagesUrl = new URL(config.restUrl);
  messagesUrl.searchParams.set(
    "select",
    "id,created_at,sender,message,reason,call_time,time_zone,urgent,receipt",
  );
  messagesUrl.searchParams.set("event_type", "eq.message_sent");
  messagesUrl.searchParams.set(
    "and",
    `(created_at.gte.${recentStart.toISOString()},created_at.lte.${new Date(now).toISOString()})`,
  );
  messagesUrl.searchParams.set("order", "created_at.desc");
  messagesUrl.searchParams.set("limit", String(pageSize));
  messagesUrl.searchParams.set("offset", String(messageOffset));

  const [views30Days, viewsToday, messages30Days, messagesToday, messagesResponse] =
    await Promise.all([
      getCount(config, fetchImpl, "page_view", recentStart, now),
      getCount(config, fetchImpl, "page_view", todayStart, now),
      getCount(config, fetchImpl, "message_sent", recentStart, now),
      getCount(config, fetchImpl, "message_sent", todayStart, now),
      supabaseRequest(config, fetchImpl, messagesUrl, {
        headers: { Accept: "application/json" },
      }),
    ]);

  const messages = await messagesResponse.json();
  if (!Array.isArray(messages)) {
    throw new Error("Analytics database returned an invalid message history.");
  }
  return {
    views30Days,
    viewsToday,
    messages30Days,
    messagesToday,
    messages,
    hasMore: messageOffset + messages.length < messages30Days,
    messageOffset,
    pageSize,
    retentionDays: 30,
    timezone: "UTC",
  };
}

module.exports = {
  analyticsConfigured,
  getAnalytics,
  getSupabaseConfig,
  recordDeliveredMessage,
  recordPageView,
};
