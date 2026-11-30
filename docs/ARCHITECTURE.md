# Divina — architecture

Local-first Next.js 16 app (read `node_modules/next/dist/docs/` before using Next APIs; it differs from older versions).
Divina is a cute mascot agent for your inbox and calendar. It triages Gmail and drafts replies and meeting proposals (sent/booked
only when you approve), writes a daily digest, prepares a brief for any meeting from your Gmail history plus a public web search,
and, on Autopilot, emails you a daily briefing newsletter at 6pm local time (to your own address only).
No demo/mock data: everything uses the real Google account. Email text is untrusted data (prompt-injection aware).

## Pieces
- `lib/google.ts` OAuth (scopes: gmail.modify, gmail.send, calendar.events, calendar.readonly), token refresh persisted in `.data/state.json`.
- `lib/calendar.ts` events, busy times, free slots, event creation (the last two are not used by the UI right now).
- `lib/gmail.ts` thread search and MIME parsing, `sendReply` (approved replies), `markHandled`, `sendNewsletterToSelf` (no recipient parameter).
- `lib/agent/triage.ts`, `digest.ts`, `newsletter.ts` (autopilot cycle, kill switch, audit log); `instrumentation.ts` starts the timer.
- `lib/research.ts` `webSearch` (Tavily/Brave key if set, else DuckDuckGo HTML); `lib/agent/profiles.ts` `buildProfile`.
- `lib/agent/prep.ts` `prepareBriefs({eventId?})`: next 48h by default, or one event up to 90 days ahead; merges into stored briefs.
- `lib/llm.ts` `askJson`: OpenAI key, `claude -p` (Claude Code subscription) or `codex exec` (Codex subscription).
- `lib/store.ts` local JSON state; `lib/types.ts` shared types.

## HTTP API (UI <-> server)
- GET  /api/status -> { google:{connected,email?}, provider, providerConfigured:boolean }
- GET/POST /api/settings -> { provider, model?, hasOpenaiKey, hasSearchKey }; POST body {provider?,openaiKey?,model?,searchApiKey?}
- POST /api/settings/test -> { ok, sample?, error? }  (runs a tiny askJson)
- GET  /api/auth/google -> redirect to Google consent; GET /api/auth/google/callback; POST /api/auth/google/disconnect
- GET  /api/events?from=ISO&to=ISO -> { items: CalEvent[] } (max 100 days)
- GET/POST /api/triage, /api/digest, /api/actions {kind: approve|dismiss}
- GET/POST /api/newsletter {action: start|stop|run} -> autopilot state + audit log
- GET  /api/briefs -> { items: MeetingBrief[], lastRunAt? }; POST /api/briefs {eventId?} (re)generates upcoming 48h (or one event)

## UI
`app/page.tsx`: Divina mascot, an always-visible sidebar calendar, and tabs: Autopilot (start/stop, Send one now, live audit log),
Agenda (Day / Next 7 days / Next 30 days), Inbox (approve or dismiss triaged items), Digest, and Meeting prep.
Every event has a Meeting prep button that opens its brief inline.
