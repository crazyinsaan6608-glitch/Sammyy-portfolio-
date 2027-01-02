const { handlePrivateStatus } = require("../../lib/private-status");

exports.handler = async (event) => {
  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64")
    : Buffer.from(event.body || "");
  const result = await handlePrivateStatus({
    method: event.httpMethod,
    headers: event.headers,
    body: rawBody,
    address: event.headers["x-nf-client-connection-ip"] || "unknown",
  });

  return {
    statusCode: result.status,
    headers: result.headers,
    body: JSON.stringify(result.body),
  };
};
