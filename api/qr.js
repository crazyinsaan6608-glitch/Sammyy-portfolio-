const QRCode = require("qrcode");
const { requestOriginFromHeaders, validateShareUrl } = require("../lib/share-link");

module.exports = async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "Method not allowed" });
    return;
  }

  const origin = requestOriginFromHeaders(request.headers);
  const shareUrl = validateShareUrl(request.query?.data, origin);
  if (!shareUrl) {
    response.status(400).json({ error: "Invalid share link." });
    return;
  }

  try {
    const svg = await QRCode.toString(shareUrl, {
      type: "svg",
      width: 240,
      margin: 2,
      color: { dark: "#09090d", light: "#f4efe6" },
    });
    response.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    response.status(200).send(svg);
  } catch (error) {
    console.error("Could not generate share QR code:", error);
    response.status(500).json({ error: "Could not generate the QR code." });
  }
};
