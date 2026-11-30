# Divina

**An autonomous inbox and calendar agent.** Every day at 6pm, Divina reads your Gmail and Google Calendar, researches the people you're meeting, writes a prep brief for each meeting, and emails you a briefing newsletter. No clicks needed.

Built for the Agentware 2026 hackathon (track: Inbox & Calendar). MIT licensed.

**Demo video:** https://youtu.be/2lGGjiT6MCU

## What she does

- **Autopilot newsletter.** Once a day she triages new mail, preps your upcoming meetings, writes a digest, and emails it to *you only*.
- **Meeting prep.** For any event (solo ones too): purpose, agenda, talking points, open items, related email threads, and a profile of each attendee from your email history and a public web search.
- **Inbox triage.** She classifies mail, drafts replies, and proposes meeting times from your free slots. Replies are sent and events booked **only when you click Approve**.
- **Safe by design.** Autopilot can only email your own address, has a Stop button, and logs everything. See [SAFETY.md](SAFETY.md).

More detail: [AGENT.md](AGENT.md) (models, tools, how it runs) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Setup (about 10 minutes)

You need **Node.js 20+**, a Google account, and one AI provider: an OpenAI API key, the `claude` CLI, or the `codex` CLI.

1. **Install**
   ```bash
   git clone https://github.com/shreyas-dhakal/divina-bot.git
   cd divina-bot
   npm install
   ```
2. **Create a Google OAuth client** by following [Google setup](#google-setup) below. Use a test Google account, because Divina reads and sends from the account you connect.
3. **Add your keys**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Keep `.env.local` private; it is gitignored.
4. **Run**
   ```bash
   npm run dev
   ```
   Open <http://localhost:3000>.
5. **Connect**: open Settings, click **Connect Google**, then choose your AI provider and press Test.
6. **Turn on autopilot**: go to the **Autopilot** tab and press **Start autopilot**. Press **Send one now** to get a newsletter immediately.

Cost: roughly one LLM call per meeting brief, one per attendee profile, and a few per inbox triage. There is no mock mode; it reads the real account you connect.

### Options (`.env.local`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | required | Your Google OAuth client |
| `GOOGLE_REDIRECT_URI` | `http://localhost:3000/api/auth/google/callback` | Must match the URI in Google Cloud |
| `NEWSLETTER_HOUR` | `18` | Local hour the daily newsletter is sent |
| `NEWSLETTER_INTERVAL_MIN` | `15` | How often the timer checks (minimum 5) |

The dev server must be running at the send time. State and tokens are stored locally in `.data/state.json`.

## Using it

| Tab | What it does |
| --- | --- |
| Autopilot | Start or stop the daily newsletter, send one now, watch the live log |
| Agenda | Your calendar; open **Meeting prep** on any event |
| Inbox | Triaged mail with drafts; Approve or Dismiss |
| Digest | Today's summary |
| Meeting prep | Briefs for the next 48 hours |

## Development

```bash
npm run lint
npm run build
```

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
