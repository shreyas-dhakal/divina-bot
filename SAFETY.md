# SAFETY.md

What is enforced in code today:

- **Nothing is sent or booked without a click.** Triage only drafts. `POST /api/actions` is the only code path that calls `sendReply` or `createEvent`, and it requires an explicit `approve` for one thread (`app/api/actions/route.ts`).
- **Autopilot can only email you.** `sendNewsletterToSelf` (`lib/gmail.ts`) has no recipient parameter; the address comes from Gmail's own profile. Autonomous runs never call `sendReply` or `createEvent`.
- **One scheduled newsletter a day.** `tick()` in `lib/agent/newsletter.ts` sends only from 6pm local time (`NEWSLETTER_HOUR`) and only if no scheduled one went out that local day. The manual **Send one now** button is user-initiated, goes only to your own address, and does not use up the day's slot.
- **Kill switch.** The Stop button sets `enabled=false`: the scheduler stops, and a run in progress re-checks the switch before each stage and before sending.
- **Audit trail.** Every cycle (sent, skipped, error, stopped) is logged with a timestamp in `.data/state.json` and shown live in the Autopilot tab.
- **Newsletter is escaped.** All email, calendar and web text is HTML-escaped when composing the newsletter.
- **Same-origin only.** `/api/actions` rejects requests whose `Origin` differs from the host.
- **Validated input.** The request body, proposed meeting (valid times, end after start, email addresses) and reply headers are checked; header injection (CR/LF), bad recipients and missing Message-IDs are rejected (`buildReplyRaw` in `lib/gmail.ts`, tests in `scripts/test-gmail-parse.mjs`).
- **No double actions.** An in-flight lock per thread, a refusal to act on already approved or dismissed items, and a check that the thread did not change during the action. Partial progress (event created, reply not yet sent) is recorded so a retry does not repeat it.
- **Recipients are fixed.** Replies go only to the original sender of the thread.
- **Untrusted text is fenced.** Email, calendar and web text is passed to the model inside data tags with an instruction to ignore instructions found there.
- **Model output is validated** with zod before it is stored or shown.
- **Bounded work.** Caps on threads per run, attendees and threads per brief.
- **Tokens stay local** in `.data/state.json`; the disconnect route revokes the token.

Not implemented, and not claimed: Trap Pack results, per-call cost tracking.
