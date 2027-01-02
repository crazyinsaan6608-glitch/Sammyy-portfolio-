const discordPingUserId = "1294966910986883093";
const { createMessagePoster } = require("./discord-poster");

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
  const content = `**New message for Sammyy (Samar)**\n<@${discordPingUserId}>`;
  let poster;
  try {
    poster = await createMessagePoster(sender, message, metadata);
  } catch (error) {
    console.error("Could not render the Discord message poster:", error);
    return { channel: "Discord", delivered: false, reason: "delivery_failed" };
  }
  const embed = {
    color: metadata.urgent ? 0xc4472a : 0xc9a84c,
    title: metadata.urgent ? `Urgent · ${safeText(metadata.reason)}` : safeText(metadata.reason),
    image: { url: "attachment://quick-call-poster.png" },
    fields: [
      { name: "Message", value: safeText(message), inline: false },
      { name: "From", value: safeText(sender), inline: true },
      { name: "Priority", value: priority, inline: true },
      {
        name: "Preferred call time",
        value: `${safeText(metadata.callTime)} (${safeText(metadata.timeZone)})`,
        inline: false,
      },
      { name: "Receipt", value: safeText(metadata.receipt), inline: false },
    ],
    footer: { text: "Quick Call · Sender name is unverified" },
    timestamp: new Date().toISOString(),
  };
  try {
    const formData = new FormData();
    formData.set(
      "payload_json",
      JSON.stringify({
        content,
        embeds: [embed],
        allowed_mentions: { parse: [], users: [discordPingUserId] },
      }),
    );
    formData.set(
      "files[0]",
      new Blob([poster], { type: "image/png" }),
      "quick-call-poster.png",
    );
    const response = await fetch(url, {
      method: "POST",
      body: formData,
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
