const QRCode = require("qrcode");
const { requestOriginFromHeaders, validateShareUrl } = require("../../lib/share-link");

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers: { Allow: "GET", "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  const origin = requestOriginFromHeaders(event.headers);
  const shareUrl = validateShareUrl(event.queryStringParameters?.data, origin);
  if (!shareUrl) {
    return {
      statusCode: 400,
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Invalid share link." }),
    };
  }

  try {
    const svg = await QRCode.toString(shareUrl, {
      type: "svg",
      width: 240,
      margin: 2,
      color: { dark: "#09090d", light: "#f4efe6" },
    });
    return {
      statusCode: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "image/svg+xml; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      },
      body: svg,
    };
  } catch (error) {
    console.error("Could not generate share QR code:", error);
    return {
      statusCode: 500,
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Could not generate the QR code." }),
    };
  }
};
