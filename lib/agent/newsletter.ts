import { sendNewsletterToSelf } from "../gmail";
import { isProviderConfigured } from "../llm";
import { getState, patchState, type NewsletterLog, type NewsletterState } from "../store";
import type { Digest, MeetingBrief, TriageItem } from "../types";
import { generateDigest } from "./digest";
import { prepareBriefs } from "./prep";
import { runTriage } from "./triage";

/** Hard limits, enforced here in code. */
const SEND_HOUR = Math.min(23, Math.max(0, Number(process.env.NEWSLETTER_HOUR ?? 18))); // local time, default 6pm
const MAX_LOG = 60;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const fresh = (): NewsletterState => ({ enabled: false, log: [] });

async function update(fn: (n: NewsletterState) => Partial<NewsletterState>, entry?: Omit<NewsletterLog, "at">) {
  await patchState((st) => {
    const n = st.newsletter ?? fresh();
    const log = entry ? [{ at: new Date().toISOString(), ...entry }, ...n.log].slice(0, MAX_LOG) : n.log;
    return { newsletter: { ...n, ...fn(n), log } };
  });
}

export async function getNewsletter(): Promise<NewsletterState> {
  return (await getState()).newsletter ?? fresh();
}

/** Kill switch: stops the scheduler and makes a run in progress stop before it sends. */
export async function setEnabled(enabled: boolean) {
  await update(() => ({ enabled }), { kind: enabled ? "skipped" : "stopped", detail: enabled ? "Autopilot turned on" : "Autopilot turned off" });
}

const list = (title: string, rows: string[]) => rows.length ? `<h3 style="margin:18px 0 6px;font-size:15px">${esc(title)}</h3><ul style="margin:0;padding-left:20px">${rows.map((r) => `<li style="margin:3px 0">${r}</li>`).join("")}</ul>` : "";

export function compose(digest: Digest, briefs: MeetingBrief[], pending: TriageItem[]): { subject: string; html: string; text: string } {
  const soon = briefs.filter((b) => Date.parse(b.end) > Date.now()).sort((a, b) => a.start.localeCompare(b.start));
  const needs = pending.filter((i) => i.category === "needs_reply" || i.category === "meeting_request").sort((a, b) => a.priority - b.priority);
  const subject = `Divina: ${digest.headline}`.slice(0, 150);

  const meetingHtml = soon.map((b) => `<div style="border:1px solid #e5e0d8;border-radius:10px;padding:14px;margin:12px 0">
<div style="font-weight:600;font-size:16px">${esc(b.title)}</div><div style="color:#6b6b6b;font-size:13px">${esc(when(b.start))}${b.meetLink ? ` · <a href="${esc(b.meetLink)}">Join</a>` : ""}</div>
<p style="margin:8px 0">${esc(b.purpose)}</p>${list("Agenda", b.agenda.map(esc))}${list("Talking points", b.talkingPoints.map(esc))}${list("Open items", b.openItems.map(esc))}
${list("People", b.attendees.map((a) => `<b>${esc(a.name ?? a.email)}</b>${a.summary ? ` — ${esc(a.summary)}` : ""}`))}</div>`).join("");
  const html = `<div style="font-family:-apple-system,Segoe UI,sans-serif;max-width:640px;margin:auto;color:#222"><h2 style="margin-bottom:4px">${esc(digest.headline)}</h2>
<div style="color:#6b6b6b;font-size:13px">Your Divina briefing</div>
${list("Needs you", digest.needsYou.length ? digest.needsYou.map(esc) : needs.map((i) => `${esc(i.subject)} — ${esc(i.summary)}`))}
${list("Today", digest.today.map(esc))}
${soon.length ? `<h3 style="margin:22px 0 0;font-size:17px">Meeting prep</h3>${meetingHtml}` : ""}
${list("Handled", digest.handled.map(esc))}
<p style="color:#9a9a9a;font-size:12px;margin-top:24px">Written and sent by Divina, an autonomous agent, to you only. Replies are never sent without your approval.</p></div>`;

  const t = (rows: string[], h: string) => rows.length ? `\n${h}\n${rows.map((r) => `- ${r}`).join("\n")}\n` : "";
  const text = `${digest.headline}\n${t(digest.needsYou, "NEEDS YOU")}${t(digest.today, "TODAY")}` +
    soon.map((b) => `\nMEETING: ${b.title} (${when(b.start)})\n${b.purpose}${t(b.agenda, "Agenda")}${t(b.talkingPoints, "Talking points")}${t(b.openItems, "Open items")}`).join("") +
    t(digest.handled, "HANDLED");
  return { subject, html, text };
}

let running = false;

/** One autonomous cycle: read mail, prep meetings, write the digest, and email it to yourself. */
export async function runNewsletter(opts: { force?: boolean } = {}): Promise<{ sent: boolean; reason: string }> {
  if (running) return { sent: false, reason: "A run is already in progress" };
  running = true;
  try {
    const st = await getState();
    if (!st.tokens?.refresh_token) return { sent: false, reason: "Google is not connected" };
    if (!(await isProviderConfigured(st))) return { sent: false, reason: "No AI provider is configured" };
    const stillOn = async () => opts.force || (await getNewsletter()).enabled;
    await update(() => ({ running: true, lastError: undefined }));

    await runTriage({ mode: "incremental" });
    if (!(await stillOn())) return { sent: false, reason: "Stopped" };
    const briefs = await prepareBriefs();
    if (!(await stillOn())) return { sent: false, reason: "Stopped" };
    const digest = await generateDigest();
    const pending = ((await getState()).triage?.items ?? []).filter((i) => i.status === "pending");

    const n = await getNewsletter();
    // Scheduled runs: once per local day. A manual "Send one now" does not use up the day's slot.
    if (!opts.force && n.lastScheduledDay === day()) {
      await update(() => ({}), { kind: "skipped", detail: "Already sent today's newsletter" });
      return { sent: false, reason: "Already sent today" };
    }
    if (!(await stillOn())) return { sent: false, reason: "Stopped" };

    const mail = compose(digest, briefs, pending);
    const { to } = await sendNewsletterToSelf(mail);
    await update(() => ({ lastSentAt: new Date().toISOString(), ...(opts.force ? {} : { lastScheduledDay: day() }) }),
      { kind: "sent", detail: `Emailed "${mail.subject}" to ${to} (${briefs.length} meetings, ${pending.length} waiting)` });
    return { sent: true, reason: "Sent" };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Newsletter failed";
    await update(() => ({ lastError: msg }), { kind: "error", detail: msg });
    return { sent: false, reason: msg };
  } finally {
    running = false;
    await update(() => ({ running: false })).catch(() => {});
  }
}

/** Called by the scheduler: runs only while autopilot is on, once a day, from SEND_HOUR local time. */
export async function tick() {
  const n = await getNewsletter();
  if (!n.enabled || n.lastScheduledDay === day() || new Date().getHours() < SEND_HOUR) return;
  await runNewsletter();
}
