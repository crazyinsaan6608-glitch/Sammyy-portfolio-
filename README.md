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

## Deploy to Netlify

1. Import this GitHub repository in Netlify using **Add new site → Import an
   existing project**.
2. Netlify reads `netlify.toml`: build command `npm run build`, publish
   directory `dist`, and function directory `netlify/functions`.
3. In the Netlify site settings, add `DISCORD_WEBHOOK_URL` under **Environment
   variables** for the production deploy.
4. Deploy the site, then trigger a new deploy after adding or changing the
   variable.

The `/api/send` route is rewritten to the Netlify Function. The webhook URL must
be configured in Netlify; Codespaces secrets are not copied automatically.