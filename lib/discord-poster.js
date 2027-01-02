const fs = require("node:fs");
const path = require("node:path");

const bundledFontConfig = path.join(process.cwd(), "assets/fonts/fonts.conf");
if (
  process.platform === "linux" &&
  !process.env.FONTCONFIG_FILE &&
  fs.existsSync("/etc/fonts/fonts.conf") &&
  fs.existsSync(bundledFontConfig)
) {
  process.env.FONTCONFIG_FILE = bundledFontConfig;
}

const sharp = require("sharp");

const posterWidth = 1200;
const posterHeight = 675;

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapText(value, maxLength = 54) {
  const words = value.replace(/\s+/gu, " ").trim().split(" ");
  const lines = [];
  let line = "";

  for (const word of words) {
    const characters = Array.from(word);
    if (characters.length > maxLength) {
      if (line) {
        lines.push(line);
        line = "";
      }
      while (characters.length > maxLength) {
        lines.push(characters.splice(0, maxLength).join(""));
      }
    }

    const next = line ? `${line} ${characters.join("")}` : characters.join("");
    if (Array.from(next).length > maxLength) {
      lines.push(line);
      line = characters.join("");
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : ["(empty message)"];
}

async function createMessagePoster(sender, message, metadata) {
  const messageLines = wrapText(message, 54);
  const messageFontSize = messageLines.length > 8 ? 17 : messageLines.length > 5 ? 21 : 26;
  const messageLineHeight =
    messageLines.length > 8 ? 21 : messageLines.length > 5 ? 26 : 35;
  const cardTop = 166;
  const cardHeight = 340;
  const detailsTop = 520;
  const messageSvg = messageLines
    .map(
      (line, index) =>
        `<text x="112" y="${cardTop + 104 + index * messageLineHeight}" class="message" font-size="${messageFontSize}">${escapeXml(line)}</text>`,
    )
    .join("");
  const callTimeText = `${metadata.callTime} · ${metadata.timeZone}`;
  const callTimeFontSize = callTimeText.length > 48 ? 14 : callTimeText.length > 34 ? 17 : 20;
  const safeSender = escapeXml(sender);
  const safeReason = escapeXml(metadata.reason.toUpperCase());
  const safeCallTime = escapeXml(callTimeText);
  const safeReceipt = escapeXml(metadata.receipt);
  const urgent = metadata.urgent;
  const accent = urgent ? "#e16b4e" : "#c9a84c";
  const priority = urgent ? "URGENT" : "NORMAL";
  const priorityWidth = urgent ? 176 : 158;
  const senderFontSize = sender.length > 52 ? 13 : sender.length > 40 ? 16 : 20;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${posterWidth}" height="${posterHeight}" viewBox="0 0 ${posterWidth} ${posterHeight}">
      <defs>
        <linearGradient id="background" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#15131a"/>
          <stop offset="1" stop-color="#08090d"/>
        </linearGradient>
        <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="${accent}"/>
          <stop offset="1" stop-color="${urgent ? "#f1a08a" : "#efd071"}"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#background)"/>
      <circle cx="1095" cy="76" r="220" fill="${accent}" opacity=".06"/>
      <circle cx="1100" cy="610" r="260" fill="#c4472a" opacity=".045"/>
      <rect x="34" y="34" width="${posterWidth - 68}" height="${posterHeight - 68}" rx="30" fill="none" stroke="${accent}" stroke-opacity=".38" stroke-width="2"/>
      <path d="M75 132h180" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
      <text x="76" y="91" class="brand">QUICK CALL</text>
      <text x="77" y="117" class="kicker">PRIVATE MESSAGE · SENDER NAME UNVERIFIED</text>
      <text x="76" y="153" class="headline">A message for Sammyy</text>
      <rect x="${posterWidth - priorityWidth - 78}" y="105" width="${priorityWidth}" height="52" rx="26" fill="${accent}" fill-opacity=".16" stroke="${accent}" stroke-opacity=".7"/>
      <text x="${posterWidth - priorityWidth / 2 - 78}" y="139" class="priority" text-anchor="middle" fill="${accent}">${priority}</text>
      <rect x="72" y="${cardTop}" width="${posterWidth - 144}" height="${cardHeight}" rx="24" fill="#111116" stroke="${accent}" stroke-opacity=".28" stroke-width="2"/>
      <text x="112" y="${cardTop + 58}" class="label">MESSAGE</text>
      ${messageSvg}
      <path d="M112 ${cardTop + cardHeight - 30}h${posterWidth - 224}" stroke="#f1eee7" stroke-opacity=".12"/>
      <text x="76" y="${detailsTop}" class="label">FROM</text>
      <text x="76" y="${detailsTop + 28}" class="detail" font-size="${senderFontSize}">${safeSender}</text>
      <text x="640" y="${detailsTop}" class="label">REASON</text>
      <text x="640" y="${detailsTop + 28}" class="detail" font-size="18">${safeReason}</text>
      <text x="76" y="${detailsTop + 55}" class="label">CALL TIME · LOCAL TIME ZONE</text>
      <text x="76" y="${detailsTop + 83}" class="detail" font-size="${callTimeFontSize}">${safeCallTime}</text>
      <text x="640" y="${detailsTop + 55}" class="label">RECEIPT</text>
      <text x="640" y="${detailsTop + 83}" class="detail" font-size="18">${safeReceipt}</text>
      <text x="76" y="${posterHeight - 48}" class="footer">Quick Call · Delivered to your private Discord channel</text>
      <text x="${posterWidth - 76}" y="${posterHeight - 48}" class="footer" text-anchor="end">${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC</text>
      <style>
        .brand { fill: #f1eee7; font: 800 34px Arial, sans-serif; letter-spacing: 5px; }
        .kicker,.label,.footer { fill: #aaa39b; font: 700 15px Arial, sans-serif; letter-spacing: 2px; }
        .headline { fill: #f1eee7; font: 700 36px Arial, sans-serif; }
        .priority { font: 700 20px Arial, sans-serif; letter-spacing: 2px; }
        .message { fill: #f1eee7; font-family: "Noto Sans Devanagari", Arial, sans-serif; font-weight: 400; }
        .detail { fill: #f1eee7; font: 700 23px "Noto Sans Devanagari", Arial, sans-serif; }
      </style>
    </svg>`;

  return sharp(Buffer.from(svg)).png({ compressionLevel: 8 }).toBuffer();
}

module.exports = { createMessagePoster, wrapText };
