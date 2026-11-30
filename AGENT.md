# AGENT.md

## What it does
Divina is a local-first Next.js app (Track: Inbox & Calendar). It:
1. **Triages the inbox** (`lib/agent/triage.ts`): reads recent Gmail threads, classifies each (needs reply, meeting request, FYI, ignore), sets a priority, drafts a reply and, for meeting requests, proposes a time chosen from your free calendar slots.
2. **Acts on approval** (`app/api/actions/route.ts`): approving an item sends the threaded Gmail reply, creates the Calendar event (optionally with Meet) and labels the thread `Divina/Handled`.
3. **Writes a daily digest** (`lib/agent/digest.ts`): needs you / today / handled.
4. **Prepares meetings** (`lib/agent/prep.ts`, `profiles.ts`): per-event brief from Gmail history and public web research on the attendees.

State is stored in `.data/state.json`. Click **Check inbox** in the Inbox tab to triage new mail.

## Autopilot newsletter (the unattended run)
`instrumentation.ts` starts a server-side timer that checks every 15 minutes (`NEWSLETTER_INTERVAL_MIN`). While **Autopilot** is on (Autopilot tab) it runs one cycle a day, from 6pm local time (`NEWSLETTER_HOUR`, default 18), in `lib/agent/newsletter.ts`:
1. triages new mail, 2. prepares briefs for upcoming meetings (solo ones too), 3. writes the digest, 4. composes an HTML + text newsletter, 5. emails it to the connected account itself.
No click is needed after Start; the dev server just has to be running at 6pm. At most one scheduled newsletter is sent per local day, only to your own address. **Send one now** sends an extra one for testing. The Autopilot tab shows a live audit log, and Stop is the kill switch.

## Models and tools
- LLM (`lib/llm.ts`, `askJson`): OpenAI API key, or the `claude -p` CLI, or the `codex exec` CLI. Chosen in Settings.
- Web search (`lib/research.ts`): Tavily or Brave if a key is set, otherwise DuckDuckGo HTML.
- Google Gmail (modify + send) and Calendar via `googleapis` and your own OAuth client.
- Next.js 16, React 19, shadcn/ui, zod. Built with AI coding assistants (Claude Code).

## Running it
See README. Needs Node 20+, a Google Cloud OAuth client and one LLM provider. There is no mock mode: it reads and acts on the real account you connect, so use a test Google account.

## What a judge can see
The Inbox tab shows each item's summary, reason, draft and proposed meeting, with Approve and Dismiss. Server logs print per-thread failures.
