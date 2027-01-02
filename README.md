# Sammyy-portfolio-

## Run the website with message delivery

The website's `/api/send` endpoint sends messages to the configured Discord
webhook. Run the local Node.js server with:

```sh
npm start
```

Add the webhook through Codespaces Secrets (or a local `.env` file), not in
browser code or committed files:

- `DISCORD_WEBHOOK_URL`: webhook for a private Discord channel where you want
  messages to appear. Create it from the channel's **Edit Channel → Integrations
  → Webhooks** settings.

Messages are sent to the configured Discord channel and ping the configured
recipient. Other mentions in visitor-submitted messages are suppressed. Restart
the server after setting or changing the webhook secret.

## Deploy to Vercel

1. Import this GitHub repository in Vercel and deploy it with the **Other**
   framework preset (no build command or output directory is needed).
2. In the Vercel project settings, add `DISCORD_WEBHOOK_URL` under
   **Environment Variables** for Production (and Preview if desired).
3. Redeploy after adding or changing the variable.

Vercel serves the static page and runs `api/send.js` as a serverless function.
The webhook URL must be configured in Vercel; Codespaces secrets are not copied
automatically.