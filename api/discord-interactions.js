const { handleDiscordInteraction } = require("../lib/discord-interactions");

const maxBodyBytes = 64 * 1024;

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
        reject(Object.assign(new Error("Request too large"), { status: 413 }));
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

  let rawBody;
  try {
    rawBody = await readRawBody(request);
  } catch (error) {
    response.status(error.status || 400).json({ error: error.message });
    return;
  }

  const result = await handleDiscordInteraction({
    method: request.method,
    headers: request.headers,
    rawBody,
  });
  if (result.status === 405) response.setHeader("Allow", "POST");
  response.status(result.status).json(result.body);
}

module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
