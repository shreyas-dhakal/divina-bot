# Divina

Divina is a local-first inbox and calendar agent (Hackathon track: Inbox & Calendar). It triages your Gmail, drafts replies, proposes meeting times from your free slots, and sends the reply and books the event only when you approve. It also writes a daily digest and per-meeting briefs. See [AGENT.md](AGENT.md) and [SAFETY.md](SAFETY.md). MIT licensed.

## Quick start
1. `npm install`
2. Follow **Google setup** below and fill `.env.local`.
3. `npm run dev`, open http://localhost:3000, connect Google, then pick an AI provider in Settings (OpenAI key, `claude` CLI, or `codex` CLI).
4. Open the **Autopilot** tab and press **Start autopilot**: every day at 6pm (local time; set `NEWSLETTER_HOUR` to change) Divina reads your mail and calendar on her own and emails you a briefing newsletter, only to you. **Send one now** sends one immediately; **Stop** is the kill switch. The dev server must be running at that time. Or open the **Inbox** tab, click **Check inbox**, then Approve or Dismiss each item.

Cost: one LLM call per brief plus one per attendee profile. No mock mode; it reads the real account you connect, so use a test Google account.

## Google setup

Divina reads your real Gmail + Calendar through your own Google Cloud OAuth client.

1. Go to <https://console.cloud.google.com/> and create a project (e.g. "Divina").
2. **APIs & Services → Library**: enable the **Gmail API** and **Google Calendar API**.
3. **APIs & Services → OAuth consent screen** (Google Auth Platform): choose **External**, fill in app name and your email, and add these scopes: `gmail.modify`, `gmail.send`, `calendar.events`, `calendar.readonly`, `openid`, `email`.
4. Under **Test users**, add the Google account you will connect. While the app is in "Testing" only listed test users can sign in (refresh tokens for Testing apps expire after 7 days; reconnect if calls start failing).
5. **Credentials → Create credentials → OAuth client ID**, type **Web application**. Add the authorized redirect URI exactly: `http://localhost:3000/api/auth/google/callback`.
6. `cp .env.example .env.local` and set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from the client you just created, then restart `npm run dev`.
7. Open <http://localhost:3000/api/auth/google> (or use the Connect button in the app), approve consent (click through "Google hasn't verified this app" → Continue). Tokens are stored locally in `.data/state.json`.

Disconnect with `POST /api/auth/google/disconnect` (revokes the token and clears local credentials).
