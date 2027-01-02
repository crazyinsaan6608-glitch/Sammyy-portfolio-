const { handlePrivateStatus } = require("../lib/private-status");

const maxBodyBytes = 2048;

function readRawBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    request.on("data", (chunk) => {
      if (settled) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > maxBodyBytes) {
        settled = true;
        reject(Object.assign(new Error("Request too large."), { status: 413 }));
        return;
      }
      chunks.push(buffer);
    });
    request.on("end", () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks));
    });
    request.on("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");

  let body = request.body;
  if (body === undefined) {
    try {
      body = await readRawBody(request);
    } catch (error) {
      response.status(error.status || 400).json({ error: error.message });
      return;
    }
  }

  const result = await handlePrivateStatus({
    method: request.method,
    headers: request.headers,
    body,
    address:
      request.headers["x-real-ip"] ||
      request.headers["x-forwarded-for"]?.split(",")[0].trim() ||
      request.socket?.remoteAddress ||
      "unknown",
  });
  for (const [name, value] of Object.entries(result.headers)) {
    response.setHeader(name, value);
  }
  response.status(result.status).json(result.body);
}

module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
