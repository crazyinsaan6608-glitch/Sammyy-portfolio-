const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { deliverDiscord } = require("./lib/discord");
const { authenticateSender, getSupabaseConfig } = require("./lib/supabase-auth");

const localServerPort = Number(process.env.PORT || 4174);
const maxBodyBytes = 8192;
const rateLimitWindowMs = 10 * 60 * 1000;
const rateLimitMax = 5;
const requestsByAddress = new Map();
const staticFiles = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/script.js", ["script.js", "text/javascript; charset=utf-8"]],
  [
    "/supabase.js",
    ["node_modules/@supabase/supabase-js/dist/umd/supabase.js", "text/javascript; charset=utf-8"],
  ],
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

  const message = typeof data.message === "string" ? data.message.trim() : "";
  if (
    data.recipient !== "Sammyy (Samar)" ||
    (data.sender !== undefined &&
      (typeof data.sender !== "string" || data.sender.trim().length > 60)) ||
    message.length < 1 ||
    message.length > 500
  ) {
    sendJson(response, 400, { error: "Invalid sender, recipient, or message." });
    return;
  }

  const identity = await authenticateSender(data.accessToken, data.sender);
  if (identity.error) {
    sendJson(response, identity.status, { error: identity.error });
    return;
  }

  const result = await deliverDiscord(identity.sender, message);
  sendJson(response, 200, {
    delivered: result.delivered ? [result.channel] : [],
    failed: result.delivered ? [] : [{ channel: result.channel, reason: result.reason }],
  });
}

const server = http.createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;

  if (request.method === "GET" && pathname === "/health") {
    sendJson(response, 200, { ok: true });
    return;
  }
  if (request.method === "GET" && pathname === "/api/config") {
    const config = getSupabaseConfig();
    sendJson(
      response,
      200,
      config
        ? { configured: true, supabaseUrl: config.url, supabaseAnonKey: config.anonKey }
        : { configured: false },
    );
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
