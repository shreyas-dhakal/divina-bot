# Divina — architecture & ownership

Local-first Next.js 16 app (READ node_modules/next/dist/docs/ before using Next APIs; it differs from older versions).
Divina is a cute mascot agent: reads Gmail + Calendar, triages, drafts replies, proposes bookings, prepares meeting briefs
(email history + web search), daily digest. NOTHING is sent/booked without a user click (approve).
No demo/mock data: everything reads the real Google account. Email text is untrusted data (prompt-injection aware).

Shared contract: `lib/types.ts`, signatures in `lib/google.ts`, `lib/gmail.ts`, `lib/calendar.ts`, `lib/store.ts`, `lib/llm.ts` (`askJson`).
Only edit files you own. Additive-only changes to shared files, and tell the coordinator.

## HTTP API (UI <-> server)
- GET  /api/status -> { google:{connected,email?}, provider, providerConfigured:boolean }
- GET/POST /api/settings -> { provider, model?, hasOpenaiKey, hasSearchKey }; POST body {provider?,openaiKey?,model?,searchApiKey?}
- POST /api/settings/test -> { ok, sample?, error? }  (runs a tiny askJson)
- GET  /api/auth/google -> redirect to Google consent; GET /api/auth/google/callback; POST /api/auth/google/disconnect
- GET  /api/triage -> { items: TriageItem[], lastRunAt? }; POST /api/triage {mode?:"incremental"|"full"} runs agent, returns same shape
- GET  /api/briefs -> { items: MeetingBrief[], lastRunAt? }; POST /api/briefs {eventId?} (re)generates upcoming 48h (or one event)
- GET  /api/digest -> Digest|null; POST /api/digest regenerates
- POST /api/actions {kind:"approve"|"dismiss", threadId, draftReply?, proposal?} -> { ok, item?, error? }
  approve = send reply (and create event if proposal) then markHandled.
Polling "email lands" trigger: UI calls POST /api/triage {mode:"incremental"} every 60s; incremental only triages threads not already in state.

## Ownership (one worker per row)
| worker | owns |
|---|---|
| providers | lib/llm.ts, app/api/settings/**, app/api/status/route.ts |
| google-oauth | lib/google.ts, app/api/auth/** , .env.example, README "Google setup" section |
| gmail | lib/gmail.ts |
| calendar | lib/calendar.ts |
| triage | lib/agent/triage.ts, app/api/triage/** |
| research | lib/research.ts (web search), lib/agent/profiles.ts |
| prep | lib/agent/prep.ts, app/api/briefs/** (uses profiles.ts/research.ts via their documented exports) |
| actions-digest | app/api/actions/**, lib/agent/digest.ts, app/api/digest/** |
| mascot-ui | components/Divina.tsx (SVG mascot with moods: idle, thinking, happy, alert, sleepy), app/globals.css theme |
| app-ui | app/page.tsx, app/layout.tsx, components/** except Divina.tsx |

research exports: `webSearch(q:string, n?:number): Promise<WebFinding[]>` and `buildProfile(p:{email:string;name?:string;contextHint?:string}): Promise<AttendeeProfile>`.
