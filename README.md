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
Each Discord notification includes a readable message field and a 16:9 PNG
poster; the bundled Noto Sans Devanagari font keeps Hindi text legible in the
image.

## Deploy to Vercel

The Vercel project uses `vercel.json` to build the static files into `dist`;
`api/send.js` handles Discord messages. Set `DISCORD_WEBHOOK_URL` as a
Production environment variable in Vercel, then deploy with:

```sh
npm run build
npx vercel deploy --prod
```

The production URL is `https://sammyy-call-ten.vercel.app`.
The owner-only status page is available at `/status`; set
`STATUS_PAGE_PASSWORD` as a Vercel Production environment variable to a unique
password of at least 10 characters, then redeploy. The password is checked
server-side and never saved in browser storage.

Private analytics uses the existing Supabase project. Run
[`supabase/analytics.sql`](./supabase/analytics.sql) in its SQL Editor, then add
`SUPABASE_SERVICE_ROLE_KEY` as a Vercel Production environment variable. The
project URL is already configured in the app; the service-role key must remain
server-only and must never be added to client code or chat. Page views count
anonymous app loads without saving IP addresses or cookies. Successfully
delivered messages (including their submitted name, text, reason, call time,
time zone, urgency, and receipt) are kept in the password-protected dashboard
for 30 days, then removed by the scheduled database cleanup. Stats start after
the database and key are configured; earlier views/messages are not available.

No sign-in is required. Visitors enter a display name and message; Discord
labels the sender as **Unverified** because names are not authenticated.
Quick Call can be installed as a PWA, keeps the static form shell available
offline for drafting, and creates same-origin QR codes for links that prefill
only the reason, call time, urgency, and language. Name and message stay out of
shared links; the clear-details button removes saved form data from that browser.
The form shows draft-save and offline state, supports a keyboard review shortcut,
offers native sharing where available, and lets visitors copy delivery receipts.

## Discord `/website status` command

The existing webhook can send message notifications, but it cannot receive
slash commands. To enable `/website status`, create a Discord application and:

1. Copy its **Application ID** and **Public Key** into Vercel Production
   environment variables named `DISCORD_APPLICATION_ID` and
   `DISCORD_PUBLIC_KEY`, then deploy.
2. Set the application's **Interactions Endpoint URL** to
   `https://sammyy-call-ten.vercel.app/api/discord-interactions`.
3. Invite the application to the server with the `applications.commands` scope.
4. Copy `.env.example` to `.env`, fill in the Application ID and the app's Bot
   Token locally, then run `npm run register:discord-command`.

Never put `DISCORD_BOT_TOKEN` in Vercel or share it in chat; it is only needed
locally to register the command. The reply reports website, PWA, offline-shell,
and QR endpoint health, deployment version, and whether the notification
webhook is configured. `/website ping` checks homepage availability and
response time, `/website link` returns the site URL, and `/website help` lists
the commands. Replies are private; the integration does not send a test message
or expose visitor data.

## Deploy to Netlify

The alternate Netlify configuration is in `netlify.toml`. Import the GitHub
repository and set `DISCORD_WEBHOOK_URL` in Netlify's environment variables.
The `/api/send`, `/api/qr`, `/api/discord-interactions`, and
`/api/private-status` routes are rewritten to Netlify functions.
