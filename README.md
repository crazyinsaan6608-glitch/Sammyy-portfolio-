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

The Vercel project uses `vercel.json` to build the static files into `dist`;
`api/send.js` handles Discord messages. Set `DISCORD_WEBHOOK_URL` as a
Production environment variable in Vercel, then deploy with:

```sh
npm run build
npx vercel deploy --prod
```

The production URL is `https://sammyy-call-ten.vercel.app`.

No sign-in is required. Visitors enter a display name and message; Discord
labels the sender as **Unverified** because names are not authenticated.

## Deploy to Netlify

The alternate Netlify configuration is in `netlify.toml`. Import the GitHub
repository and set `DISCORD_WEBHOOK_URL` in Netlify's environment variables.
The `/api/send` route is rewritten to a Netlify function.