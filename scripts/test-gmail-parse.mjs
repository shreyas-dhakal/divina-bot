import assert from "node:assert/strict";
import { test } from "node:test";
import * as gmail from "../lib/gmail.ts";

const data = (text) => Buffer.from(text).toString("base64url");
const part = (mimeType, text) => ({ mimeType, body: { data: data(text) } });

test("prefers nested plain text and removes quoted replies and signatures", () => {
  const payload = {
    mimeType: "multipart/mixed",
    parts: [
      { ...part("text/plain", "Attachment"), filename: "notes.txt" },
      { mimeType: "multipart/alternative", parts: [
        part("text/html", "<p>HTML version</p>"),
        part("text/plain", "Café on Tuesday?\r\n\r\n-- \r\nAlex\r\n\r\nOn Tuesday,\r\nCharlie wrote:\r\n> Earlier email"),
      ] },
    ],
  };
  assert.equal(gmail.parseMimeBody(payload), "Café on Tuesday?");
});

test("converts HTML to text and removes script content and quoted HTML", () => {
  const payload = part("text/html", '<head><title>Discard</title></head><p>A &amp; B<br>Tuesday &#x1F4C5;</p><script>alert(1)</script><div class="gmail_quote"><div>Earlier email</div></div>');
  assert.equal(gmail.parseMimeBody(payload), "A & B\nTuesday 📅");
});

test("caps bodies at 8000 characters and retains inline replies", () => {
  assert.equal(gmail.parseMimeBody(part("text/plain", "x".repeat(9000))).length, 8000);
  assert.equal(gmail.parseMimeBody(part("text/plain", "> First question\nFirst answer\n> Second question\nSecond answer")), "First answer\nSecond answer");
});

test("decodes declared MIME charsets and external text body data", () => {
  const payload = {
    mimeType: "text/plain",
    headers: [{ name: "Content-Type", value: 'text/plain; charset="iso-8859-1"' }],
    body: { attachmentId: "body-part", data: "" },
  };
  const body = Buffer.from("Café", "latin1").toString("base64url");
  assert.equal(gmail.parseMimeBody(payload, new Map([["body-part", body]])), "Café");
});

const reply = {
  from: "sender@example.test",
  to: ["recipient@example.test"],
  cc: ["copy@example.test"],
  subject: "Re: Agenda",
  body: "Confirmed ✓\nThanks!",
  messageId: "<parent@example.test>",
  references: "<root@example.test>\r\n <previous@example.test>",
  date: new Date("2026-11-28T00:00:00Z"),
};

test("encodes a threaded reply with CRLF and a UTF-8 body", () => {
  const encoded = gmail.buildReplyRaw(reply);
  assert.match(encoded, /^[\w-]+$/);
  const [headers, body] = Buffer.from(encoded, "base64url").toString("utf8").split("\r\n\r\n");
  assert.match(headers, /(?:^|\r\n)Subject: Re: Agenda\r\n/);
  assert.match(headers, /(?:^|\r\n)Cc: copy@example.test\r\n/);
  assert.match(headers, /(?:^|\r\n)In-Reply-To: <parent@example.test>\r\n/);
  assert.match(headers, /(?:^|\r\n)References: <root@example.test> <previous@example.test> <parent@example.test>\r\n/);
  assert.equal(Buffer.from(body, "base64").toString("utf8"), "Confirmed ✓\r\nThanks!");
});

test("rejects injected fields and missing parent ids", () => {
  assert.throws(() => gmail.buildReplyRaw({ ...reply, subject: "Agenda\r\nBcc: extra@example.test" }));
  assert.throws(() => gmail.buildReplyRaw({ ...reply, to: ["recipient@example.test, extra@example.test"] }));
  assert.throws(() => gmail.buildReplyRaw({ ...reply, messageId: "gmail-resource-id" }));
});

test("adds Re: and encodes a non-ASCII subject", () => {
  const encoded = gmail.buildReplyRaw({ ...reply, subject: "Café" });
  const raw = Buffer.from(encoded, "base64url").toString("ascii");
  const subject = raw.match(/\r\nSubject: =\?UTF-8\?B\?([^?]+)\?=\r\n/);
  assert.ok(subject);
  assert.equal(Buffer.from(subject[1], "base64").toString("utf8"), "Re: Café");
});
