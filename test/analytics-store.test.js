const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  getAnalytics,
  getSupabaseConfig,
  recordDeliveredMessage,
  recordPageView,
} = require("../lib/analytics-store");

const environment = {
  SUPABASE_URL: "https://voxrtxpjufjkyzpkhyal.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "unit-test-service-role-key",
};

test("requires HTTPS Supabase configuration and inserts anonymous page-view events", async () => {
  assert.equal(getSupabaseConfig({ SUPABASE_URL: "http://example.com", SUPABASE_SERVICE_ROLE_KEY: "key" }), null);
  assert.equal(getSupabaseConfig({ ...environment, SUPABASE_URL: "https://evil.example.com" }), null);

  let insertedEvent;
  let requestOptions;
  await recordPageView(environment, async (_url, options) => {
    requestOptions = options;
    insertedEvent = JSON.parse(options.body);
    return new Response(null, { status: 201 });
  });
  assert.deepEqual(insertedEvent, { event_type: "page_view" });
  assert.equal(requestOptions.method, "POST");
  assert.equal(requestOptions.headers.Authorization, `Bearer ${environment.SUPABASE_SERVICE_ROLE_KEY}`);
  assert.equal(JSON.stringify(insertedEvent).includes("ip"), false);
});

test("stores complete message details only as a delivered-message event", async () => {
  let insertedEvent;
  await recordDeliveredMessage(
    {
      sender: "Unverified name",
      message: "Please call after work.",
      reason: "Call me back",
      callTime: "Evening",
      timeZone: "Asia/Kolkata",
      urgent: false,
    },
    "QC-123456ABCDEF",
    environment,
    async (_url, options) => {
      insertedEvent = JSON.parse(options.body);
      return new Response(null, { status: 201 });
    },
  );

  assert.deepEqual(insertedEvent, {
    event_type: "message_sent",
    sender: "Unverified name",
    message: "Please call after work.",
    reason: "Call me back",
    call_time: "Evening",
    time_zone: "Asia/Kolkata",
    urgent: false,
    receipt: "QC-123456ABCDEF",
  });
});

test("returns exact 30-day and today counts plus paginated full message records", async () => {
  const now = Date.UTC(2027, 0, 2, 14);
  const messages = [
    {
      id: 1,
      created_at: "2027-01-02T13:00:00Z",
      sender: "Unverified · Alex",
      message: "Call me after work.",
      reason: "Call me back",
      call_time: "Evening",
      time_zone: "Asia/Kolkata",
      urgent: true,
      receipt: "QC-123",
    },
  ];
  const requestedUrls = [];

  const analytics = await getAnalytics(environment, {
    now,
    messageOffset: 100,
    fetchImpl: async (url, options) => {
      const requestUrl = new URL(url);
      requestedUrls.push(requestUrl);
      if (options.method === "HEAD") {
        const eventType = requestUrl.searchParams.get("event_type");
        const isToday = requestUrl.searchParams.get("and").includes("T00:00:00.000Z");
        const count =
          eventType === "eq.page_view"
            ? isToday
              ? 4
              : 27
            : isToday
              ? 2
              : 8;
        return new Response(null, {
          status: 200,
          headers: { "content-range": `0-0/${count}` },
        });
      }
      assert.equal(requestUrl.searchParams.get("offset"), "100");
      return Response.json(messages);
    },
  });

  assert.equal(analytics.views30Days, 27);
  assert.equal(analytics.viewsToday, 4);
  assert.equal(analytics.messages30Days, 8);
  assert.equal(analytics.messagesToday, 2);
  assert.deepEqual(analytics.messages, messages);
  assert.equal(analytics.hasMore, false);
  assert.equal(requestedUrls.length, 5);
});
