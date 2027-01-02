const discordPingUserId = "1294966910986883093";

function discordWebhookUrl() {
  const value = process.env.DISCORD_WEBHOOK_URL;
  if (!value) return null;

  try {
    const url = new URL(value);
    if (
      url.protocol === "https:" &&
      ["discord.com", "discordapp.com"].includes(url.hostname) &&
      url.pathname.startsWith("/api/webhooks/")
    ) {
      return url;
    }
  } catch {
    return null;
  }
  return null;
}

async function deliverDiscord(sender, message, metadata) {
  const url = discordWebhookUrl();
  if (!url) {
    return { channel: "Discord", delivered: false, reason: "not_configured" };
  }

  const safeText = (text) => text.replace(/@/g, "@\u200b");
  const priority = metadata.urgent ? "URGENT" : "Normal";
  const content = `**New message for Sammyy (Samar)**\n<@${discordPingUserId}>\n**From:** ${safeText(sender)}\n**Reason:** ${safeText(metadata.reason)}\n**Preferred call time:** ${safeText(metadata.callTime)} (${safeText(metadata.timeZone)})\n**Priority:** ${priority}\n**Receipt:** ${safeText(metadata.receipt)}\n\n${safeText(message)}`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content,
        allowed_mentions: { parse: [], users: [discordPingUserId] },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error("Discord webhook rejected delivery:", response.status);
      return { channel: "Discord", delivered: false, reason: "delivery_failed" };
    }
    return { channel: "Discord", delivered: true };
  } catch {
    console.error("Discord webhook request failed");
    return { channel: "Discord", delivered: false, reason: "delivery_failed" };
  }
}

module.exports = { deliverDiscord };
