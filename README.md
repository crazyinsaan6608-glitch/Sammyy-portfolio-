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
`api/send.js` handles Discord messages. Set `DISCORD_WEBHOOK_URL`,
`SUPABASE_URL`, and `SUPABASE_ANON_KEY` as Production environment variables in
Vercel, then deploy with:

```sh
npm run build
npx vercel deploy --prod
```

The production URL is `https://sammyy-call-ten.vercel.app`.

## Configure sign-in

The message form is available only after Google, GitHub, Discord, or anonymous
guest sign-in. Authenticated account names and guest status are verified by the
server before a message is sent. Guest names are unverified and include a short
Supabase user ID in the Discord message.

1. Create a Supabase project and enable **Anonymous Sign-Ins** under
   **Authentication → Sign In / Providers**.
2. Enable Google, GitHub, and Discord under **Authentication → Sign In /
   Providers**, and enter each provider's OAuth client credentials. For each
   provider, use the Supabase project's callback URL shown on that provider's
   Supabase settings page.
3. In **Authentication → URL Configuration**, set the site URL to
   `https://sammyy-call-ten.vercel.app` and add these redirect URLs:
   `https://sammyy-call-ten.vercel.app/**` and `http://localhost:4174/**`.
4. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` as environment variables in
   Vercel and Netlify. Use the project URL and the public anon/publishable key
   from Supabase's API settings. Never use a service-role key.
5. Redeploy after setting the variables. For local development, set the same
   two variables in `.env` before running `npm start`.

The site's `/api/config` endpoint exposes only the public project URL and
anon/publishable key needed by the browser. The server verifies each submitted
access token with Supabase before forwarding a message to Discord.

## Deploy to Netlify

The alternate Netlify configuration is in `netlify.toml`. Import the GitHub
repository and set `DISCORD_WEBHOOK_URL`, `SUPABASE_URL`, and
`SUPABASE_ANON_KEY` in Netlify's environment variables. The `/api/send` and
`/api/config` routes are rewritten to Netlify functions.