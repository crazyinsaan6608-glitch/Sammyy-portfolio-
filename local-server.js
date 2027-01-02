const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { deliverDiscord } = require("./lib/discord");
const { createReceiptId, parseMessageRequest } = require("./lib/message-request");
const QRCode = require("qrcode");
const { validateShareUrl } = require("./lib/share-link");
const { handlePrivateStatus } = require("./lib/private-status");
const {
  analyticsConfigured,
  recordDeliveredMessage,
  recordPageView,
} = require("./lib/analytics-store");
const { allowPageView } = require("./lib/page-view-rate-limit");

const localServerPort = Number(process.env.PORT || 4174);
const maxBodyBytes = 8192;
const rateLimitWindowMs = 10 * 60 * 1000;
const rateLimitMax = 5;
const requestsByAddress = new Map();
const staticFiles = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/script.js", ["script.js", "text/javascript; charset=utf-8"]],
  ["/app.webmanifest", ["app.webmanifest", "application/manifest+json; charset=utf-8"]],
  ["/quick-call-icon.svg", ["quick-call-icon.svg", "image/svg+xml"]],
  ["/service-worker.js", ["service-worker.js", "text/javascript; charset=utf-8"]],
  ["/status", ["status.html", "text/html; charset=utf-8"]],
  ["/status.html", ["status.html", "text/html; charset=utf-8"]],
  ["/status.js", ["status.js", "text/javascript; charset=utf-8"]],
  ["/status.css", ["status.css", "text/css; charset=utf-8"]],
]);

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

function parseBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    let size = 0;
    let settled = false;
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      if (settled) return;
      size += Buffer.byteLength(chunk);
      if (size > maxBodyBytes) {
        settled = true;
        reject(Object.assign(new Error("Request too large"), { status: 413 }));
        request.resume();
        return;
      }
      body += chunk;
    });
    request.on("end", () => {
      if (settled) return;
      try {
        resolve(JSON.parse(body));
      } catch {
        settled = true;
        reject(Object.assign(new Error("Invalid JSON"), { status: 400 }));
      }
    });
    request.on("error", (error) => {
      if (!settled) reject(error);
    });
  });
}

function checkRateLimit(address) {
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

async function handleSend(request, response) {
  if (!request.headers["content-type"]?.includes("application/json")) {
    sendJson(response, 415, { error: "Expected application/json" });
    return;
  }

  const address = request.socket.remoteAddress || "unknown";
  if (!checkRateLimit(address)) {
    sendJson(response, 429, { error: "Too many messages. Try again later." });
    return;
  }

  let data;
  try {
    data = await parseBody(request);
  } catch (error) {
    if (!response.destroyed) {
      sendJson(response, error.status || 400, { error: error.message });
    }
    return;
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    sendJson(response, 400, { error: "Invalid sender, recipient, or message." });
    return;
  }

  const requestData = parseMessageRequest(data);
  if (!requestData) {
    sendJson(response, 400, { error: "Invalid sender, recipient, or message." });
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
  sendJson(response, 200, {
    delivered: result.delivered ? [result.channel] : [],
    failed: result.delivered ? [] : [{ channel: result.channel, reason: result.reason }],
    receipt: result.delivered ? receipt : null,
    analyticsSaved,
  });
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const pathname = requestUrl.pathname;

  if (request.method === "GET" && pathname === "/health") {
    sendJson(response, 200, { ok: true });
    return;
  }
  if (pathname === "/api/analytics") {
    if (request.method !== "POST") {
      response.setHeader("Allow", "POST");
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    if (!request.headers["content-type"]?.includes("application/json")) {
      sendJson(response, 415, { error: "Expected application/json." });
      return;
    }
    const origin = request.headers.origin;
    if (origin && origin !== requestUrl.origin) {
      sendJson(response, 403, { error: "Request origin not allowed." });
      return;
    }
    let data;
    try {
      data = await parseBody(request);
    } catch (error) {
      sendJson(response, error.status || 400, { error: error.message });
      return;
    }
    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      data.eventType !== "page_view" ||
      Object.keys(data).length !== 1
    ) {
      sendJson(response, 400, { error: "Invalid analytics event." });
      return;
    }
    if (!allowPageView(request.socket.remoteAddress || "unknown")) {
      sendJson(response, 429, { error: "Too many page-view events." });
      return;
    }
    if (!analyticsConfigured()) {
      sendJson(response, 503, { error: "Analytics storage is not configured." });
      return;
    }
    try {
      await recordPageView();
      sendJson(response, 202, { recorded: true });
    } catch (error) {
      console.error("Could not record anonymous page view:", error);
      sendJson(response, 503, { error: "Analytics storage is unavailable." });
    }
    return;
  }
  if (pathname === "/api/private-status") {
    let body;
    try {
      body = await parseBody(request);
    } catch (error) {
      sendJson(response, error.status || 400, { error: error.message });
      return;
    }
    const result = await handlePrivateStatus({
      method: request.method,
      headers: request.headers,
      body,
      address: request.socket.remoteAddress || "unknown",
    });
    response.writeHead(result.status, result.headers);
    response.end(JSON.stringify(result.body));
    return;
  }
  if (pathname === "/api/qr") {
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      sendJson(response, 405, { error: "Method not allowed" });
      return;
    }

    const shareUrl = validateShareUrl(requestUrl.searchParams.get("data"), requestUrl.origin);
    if (!shareUrl) {
      sendJson(response, 400, { error: "Invalid share link." });
      return;
    }

    try {
      const svg = await QRCode.toString(shareUrl, {
        type: "svg",
        width: 240,
        margin: 2,
        color: { dark: "#09090d", light: "#f4efe6" },
      });
      response.writeHead(200, {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      response.end(svg);
    } catch (error) {
      console.error("Could not generate share QR code:", error);
      sendJson(response, 500, { error: "Could not generate the QR code." });
    }
    return;
  }
  if (request.method === "POST" && pathname === "/api/send") {
    await handleSend(request, response);
    return;
  }

  const file = staticFiles.get(pathname);
  if (request.method === "GET" && file) {
    const [fileName, contentType] = file;
    response.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    fs.createReadStream(path.join(__dirname, fileName)).pipe(response);
    return;
  }

  sendJson(response, 404, { error: "Not found" });
});

server.listen(localServerPort, "0.0.0.0", () => {
  console.log(`Quick Call server listening on port ${localServerPort}`);
});
