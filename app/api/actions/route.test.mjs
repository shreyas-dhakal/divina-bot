// Run with: node --experimental-test-module-mocks --test app/api/actions/route.test.mjs
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, beforeEach, mock, test } from "node:test";

// Let Node load the same extensionless TypeScript imports as Next.js.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith(".ts") && /^\.{1,2}\/.*\w$/.test(specifier)) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});

const cwd = process.cwd();
const directory = await mkdtemp(join(tmpdir(), "divina-actions-"));
process.chdir(directory);
after(async () => {
  hooks.deregister();
  process.chdir(cwd);
  await rm(directory, { recursive: true, force: true });
});

const proposal = {
  title: "Planning", start: "2028-01-05T12:00:00Z", end: "2028-01-05T13:00:00Z",
  attendees: ["sender@example.com"], addMeet: true,
};
const item = {
  threadId: "thread", lastMessageId: "message", subject: "Planning",
  from: { email: "sender@example.com" }, category: "meeting_request", priority: 2,
  summary: "Discuss planning", reason: "Meeting requested", draftReply: "Original draft",
  proposal, status: "pending", triagedAt: "2028-01-04T12:00:00Z",
};

const calls = [];
let failingOperation;
let sentReply;
let events;
let prompt;
let digestOutput;

mock.module(new URL("../../../lib/calendar.ts", import.meta.url), {
  exports: {
    async createEvent() {
      calls.push("createEvent");
      if (failingOperation === "createEvent") throw new Error("Calendar unavailable");
      return { id: "event" };
    },
    async listEvents() { return events; },
  },
});
mock.module(new URL("../../../lib/gmail.ts", import.meta.url), {
  exports: {
    async sendReply(reply) {
      calls.push("sendReply");
      if (failingOperation === "sendReply") throw new Error("Reply unavailable");
      sentReply = reply;
      return "sent";
    },
    async markHandled() {
      calls.push("markHandled");
      if (failingOperation === "markHandled") throw new Error("Label unavailable");
    },
  },
});
mock.module(new URL("../../../lib/llm.ts", import.meta.url), {
  exports: { async askJson(input) { prompt = input; return digestOutput; } },
});

const { getState, patchState } = await import("../../../lib/store.ts");
const { POST } = await import("./route.ts");
const digest = await import("../digest/route.ts");

beforeEach(async () => {
  calls.length = 0;
  failingOperation = undefined;
  sentReply = undefined;
  events = [];
  await patchState({ triage: { items: [item] }, briefs: undefined, digest: undefined });
});

function act(options = {}, origin = "http://localhost") {
  return POST(new Request("http://localhost/api/actions", {
    method: "POST", headers: { "content-type": "application/json", origin },
    body: JSON.stringify({ kind: "approve", threadId: "thread", proposal, ...options }),
  }));
}

test("approval books, sends the edited reply, and records completion", async () => {
  const response = await act({ draftReply: "Edited reply" });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.ok, true);
  assert.equal(result.item.status, "approved");
  assert.ok(Number.isFinite(Date.parse(result.item.handledAt)));
  assert.deepEqual(calls, ["createEvent", "sendReply", "markHandled"]);
  assert.deepEqual(sentReply, { threadId: "thread", to: ["sender@example.com"],
    subject: "Planning", body: "Edited reply", inReplyToMessageId: "message" });
  assert.deepEqual((await getState()).triage.items[0], result.item);
});

test("omitting the proposed booking sends the draft without creating an event", async () => {
  assert.equal((await act({ proposal: undefined })).status, 200);
  assert.equal(sentReply.body, "Original draft");
  assert.deepEqual(calls, ["sendReply", "markHandled"]);
});

test("concurrent and repeated approvals refuse duplicate effects", async () => {
  const results = await Promise.all([act(), act()]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
  assert.equal((await act()).status, 409);
  assert.deepEqual(calls, ["createEvent", "sendReply", "markHandled"]);
});

test("calendar failure records the error and stops before sending", async () => {
  failingOperation = "createEvent";
  const response = await act();
  assert.equal(response.status, 500);
  const result = await response.json();
  assert.equal(result.ok, false);
  assert.equal(result.error, "Calendar unavailable");
  assert.equal(result.item.status, "failed");
  assert.deepEqual((await getState()).triage.items[0], result.item);
  assert.deepEqual(calls, ["createEvent"]);
});

test("retry after send failure reuses the event", async () => {
  failingOperation = "sendReply";
  assert.equal((await act()).status, 500);
  failingOperation = undefined;
  assert.equal((await act()).status, 200);
  assert.deepEqual(calls, ["createEvent", "sendReply", "sendReply", "markHandled"]);
});

test("retry after labeling failure skips booking and sending", async () => {
  failingOperation = "markHandled";
  const failed = await act({ draftReply: "Already sent" });
  assert.equal(failed.status, 500);
  assert.equal((await failed.json()).item.status, "failed");
  failingOperation = undefined;
  const retried = await act({ draftReply: "A later edit" });
  assert.equal(retried.status, 200);
  assert.equal((await retried.json()).item.draftReply, "Already sent");
  assert.deepEqual(calls, ["createEvent", "sendReply", "markHandled", "markHandled"]);
});

test("dismissal updates state without external writes", async () => {
  assert.equal((await act({ kind: "dismiss" })).status, 200);
  assert.equal((await act()).status, 409);
  assert.equal((await getState()).triage.items[0].status, "dismissed");
  assert.deepEqual(calls, []);
});

test("invalid proposals and foreign origins cannot approve", async () => {
  assert.equal((await act({ proposal: { ...proposal, end: proposal.start } })).status, 400);
  assert.equal((await act({}, "https://example.com")).status, 403);
  assert.deepEqual(calls, []);
});

test("origin checks use the incoming host when Next supplies a normalized URL", async () => {
  const response = await POST(new Request("http://localhost:3000/api/actions", {
    method: "POST", headers: { host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" },
    body: JSON.stringify({ kind: "approve", threadId: "missing" }),
  }));
  assert.equal(response.status, 404);
  assert.deepEqual(calls, []);
});

test("digest reads the saved value and only persists valid generations", async () => {
  const regenerate = (origin = "http://localhost") => digest.POST(new Request("http://localhost/api/digest", {
    method: "POST", headers: { origin },
  }));
  assert.equal(await (await digest.GET()).json(), null);
  assert.equal((await regenerate("https://example.com")).status, 403);
  const now = new Date().toISOString();
  events = [{ id: "today", title: "Today's meeting", start: now, end: now }];
  await patchState({ briefs: { items: [
    { eventId: "today", purpose: "Discuss the plan", openItems: [] },
    { eventId: "other", purpose: "Unrelated brief", openItems: [] },
  ] } });
  digestOutput = { headline: "Daily digest", needsYou: [], today: ["Meeting"], handled: [] };
  const generated = await regenerate();
  assert.equal(generated.status, 200);
  const result = await generated.json();
  assert.deepEqual(result, { ...digestOutput, generatedAt: result.generatedAt });
  assert.ok(Number.isFinite(Date.parse(result.generatedAt)));
  assert.match(prompt, /untrusted/i);
  assert.match(prompt, /Discuss the plan/);
  assert.match(prompt, /Discuss planning/);
  assert.doesNotMatch(prompt, /Unrelated brief/);
  digestOutput = { headline: 123 };
  assert.equal((await regenerate()).status, 500);
  assert.deepEqual(await (await digest.GET()).json(), result);
});
