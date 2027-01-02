const { handleDiscordInteraction } = require("../../lib/discord-interactions");

exports.handler = async (event) => {
  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64")
    : Buffer.from(event.body || "");
  const result = await handleDiscordInteraction({
    method: event.httpMethod,
    headers: event.headers,
    rawBody,
  });

  return {
    statusCode: result.status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...(result.status === 405 ? { Allow: "POST" } : {}),
    },
    body: JSON.stringify(result.body),
  };
};
