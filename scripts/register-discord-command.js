const applicationId = process.env.DISCORD_APPLICATION_ID;
const botToken = process.env.DISCORD_BOT_TOKEN;

async function registerCommand() {
  if (!applicationId || !botToken) {
    throw new Error("Set DISCORD_APPLICATION_ID and DISCORD_BOT_TOKEN in your local .env file.");
  }

  const response = await fetch(
    `https://discord.com/api/v10/applications/${applicationId}/commands`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        {
          name: "website",
          description: "Check Quick Call website status",
          options: [
            {
              type: 1,
              name: "status",
              description: "Show detailed website and feature health",
            },
            {
              type: 1,
              name: "ping",
              description: "Check website availability and response time",
            },
            {
              type: 1,
              name: "link",
              description: "Get the Quick Call website link",
            },
            {
              type: 1,
              name: "help",
              description: "Show available website commands",
            },
          ],
        },
      ]),
    },
  );

  if (!response.ok) {
    throw new Error(`Discord command registration failed with HTTP ${response.status}.`);
  }

  console.log("Registered /website status.");
}

registerCommand().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
