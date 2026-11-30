import { MIMEType } from "node:util";
import { gmail, type gmail_v1 } from "googleapis/build/src/apis/gmail";
import { getAuthClient } from "./google";
import type { MailMessage, MailThread, Person } from "./types";

const userId = "me";
const handledLabel = "Divina/Handled";
const textMimeTypes = ["text/plain", "text/html"] as const;
const messageIdPattern = /<[^<>\s@]+@[^<>\s@]+>/g;
const mailboxPattern = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+$/;

async function getGmail() {
  return gmail({ version: "v1", auth: await getAuthClient() });
}

function header(part: gmail_v1.Schema$MessagePart | null | undefined, name: string): string {
  return (part?.headers?.find((item) => item.name?.toLowerCase() === name)?.value ?? "")
    .replace(/\r?\n[ \t]+/g, " ").trim();
}

function decodeText(bytes: Uint8Array, charset?: string): string {
  try {
    return new TextDecoder(charset || "utf-8").decode(bytes);
  } catch {
    return Buffer.from(bytes).toString("utf8");
  }
}

function decodeHeader(value: string): string {
  return value.replace(/(\?=)[ \t]+(?==\?)/g, "$1")
    .replace(/=\?([^?]+)\?([bq])\?([^?]+)\?=/gi, (_, charset: string, encoding: string, encoded: string) => {
      const bytes = encoding.toLowerCase() === "b"
        ? Buffer.from(encoded, "base64")
        : Buffer.from(encoded.replace(/_/g, " ").replace(/=([\da-f]{2})/gi, (_, hex: string) =>
          String.fromCharCode(Number.parseInt(hex, 16))), "latin1");
      return decodeText(bytes, charset);
    });
}

function people(value: string): Person[] {
  // Keep quoted display names and angle addresses intact when splitting a list.
  const addresses = value.match(/(?:[^,"<]|"(?:\\.|[^"\\])*"|<[^<>]*>)+/g) ?? [];
  return addresses.flatMap((address) => {
    const angle = address.match(/^(.*?)<([^<>]+)>\s*$/);
    const email = (angle?.[2] ?? address).trim();
    if (!mailboxPattern.test(email)) return [];
    const name = decodeHeader(angle?.[1].trim().replace(/^"(.*)"$/, "$1").replace(/\\(["\\])/g, "$1") ?? "");
    return [name ? { email, name } : { email }];
  });
}

function* textParts(part?: gmail_v1.Schema$MessagePart | null): Generator<gmail_v1.Schema$MessagePart> {
  if (!part || part.filename || /^attachment\b/i.test(header(part, "content-disposition"))) return;
  const mimeType = part.mimeType?.toLowerCase();
  if (mimeType === "text/plain" || mimeType === "text/html") yield part;
  if (mimeType?.startsWith("multipart/")) {
    for (const child of part.parts ?? []) yield* textParts(child);
  }
}

function orderedTextParts(payload?: gmail_v1.Schema$MessagePart | null) {
  const parts = Array.from(textParts(payload));
  return textMimeTypes.flatMap((type) => parts.filter((part) => part.mimeType?.toLowerCase() === type));
}

function decodeEntities(text: string): string {
  const entities: Record<string, string> = {
    amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: '"',
    copy: "©", reg: "®", hellip: "…", ndash: "–", mdash: "—",
    lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•",
  };
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, key: string) => {
    if (!key.startsWith("#")) return Object.hasOwn(entities, key) ? entities[key] : entity;
    const hex = key[1].toLowerCase() === "x";
    const point = Number.parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
    return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
      ? String.fromCodePoint(point)
      : "\uFFFD";
  });
}

function htmlToText(html: string): string {
  const hidden: string[] = [];
  const tokens = /<!--[\s\S]*?(?:-->|$)|<\/?[a-z](?:[^"'<>]|"[^"]*"|'[^']*')*>|<![^>]*>|[^<]+|</gi;
  const text = Array.from(html.matchAll(tokens), ([token]) => {
    if (token.startsWith("<!")) return "";
    const tag = token.match(/^<(\/?)([\w:-]+)/);
    if (!tag) return hidden.length ? "" : token.replace(/\s+/g, " ");

    const [, closing, rawName] = tag;
    const name = rawName.toLowerCase();
    if (hidden.length) {
      if (name === hidden[hidden.length - 1]) {
        if (closing) hidden.pop();
        else hidden.push(name);
      }
      return "";
    }
    const classes = token.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)?.slice(1).join(" ");
    if (!closing && (/^(head|script|style|blockquote)$/.test(name) ||
      /(?:^|\s)(?:gmail_quote|yahoo_quoted)(?:\s|$)/.test(classes ?? ""))) {
      hidden.push(name);
      return "\n";
    }
    return /^(br|div|hr|li|p|tr|h[1-6])$/.test(name) ? "\n" : "";
  }).join("");
  return decodeEntities(text).replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n");
}

function cleanBody(text: string): string {
  const normalized = text.replace(/\r\n?/g, "\n");
  const historyStart = normalized.search(/^[ \t]*(?:On [^\n]*(?:\n[^\n]+){0,2}? wrote:|[- ]{2,}(?:Original Message|Forwarded message)[- ]*|--|Sent from my (?:iPhone|iPad|Android))[ \t]*$/im);
  return (historyStart < 0 ? normalized : normalized.slice(0, historyStart))
    .split("\n").filter((line) => !/^\s*>/.test(line)).join("\n")
    .trim().slice(0, 8000).replace(/[\uD800-\uDBFF]$/, "");
}

function readTextPart(part: gmail_v1.Schema$MessagePart, data: string): string {
  const contentType = header(part, "content-type");
  let charset: string | undefined;
  try {
    if (contentType) charset = new MIMEType(contentType).params.get("charset") ?? undefined;
  } catch {
    // Use UTF-8 when the part has a malformed Content-Type.
  }
  const text = decodeText(Buffer.from(data, "base64url"), charset);
  return cleanBody(part.mimeType?.toLowerCase() === "text/html" ? htmlToText(text) : text);
}

/** Reads the first usable plain-text part, or falls back to HTML. Data remains untrusted. */
export function parseMimeBody(
  payload?: gmail_v1.Schema$MessagePart | null,
  externalBodies?: ReadonlyMap<string, string>,
): string {
  for (const part of orderedTextParts(payload)) {
    const data = part.body?.data || externalBodies?.get(part.body?.attachmentId ?? "");
    const body = data && readTextPart(part, data);
    if (body) return body;
  }
  return "";
}

async function readBody(api: gmail_v1.Gmail, message: gmail_v1.Schema$Message): Promise<string> {
  for (const part of orderedTextParts(message.payload)) {
    let data = part.body?.data;
    if (!data && part.body?.attachmentId && message.id) {
      const result = await api.users.messages.attachments.get({
        userId, messageId: message.id, id: part.body.attachmentId,
      });
      data = result.data.data;
    }
    const body = data && readTextPart(part, data);
    if (body) return body;
  }
  return "";
}

async function readThread(api: gmail_v1.Gmail, id: string): Promise<MailThread> {
  const { data } = await api.users.threads.get({ userId, id, format: "full" });
  const messages: MailMessage[] = await Promise.all((data.messages ?? []).map(async (message) => {
    const { payload } = message;
    const receivedAt = message.internalDate ? Number(message.internalDate) : NaN;
    const date = new Date(Number.isFinite(receivedAt) ? receivedAt : header(payload, "date"));
    return {
      id: message.id ?? "",
      threadId: message.threadId ?? id,
      from: people(header(payload, "from"))[0] ?? { email: "" },
      to: people(header(payload, "to")),
      cc: people(header(payload, "cc")),
      subject: decodeHeader(header(payload, "subject")),
      date: Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString(),
      snippet: decodeEntities(message.snippet ?? ""),
      body: await readBody(api, message),
      messageIdHeader: header(payload, "message-id"),
      references: header(payload, "references") || undefined,
      labelIds: message.labelIds ?? [],
    };
  }));
  messages.sort((a, b) => a.date.localeCompare(b.date));
  return {
    id: data.id ?? id,
    subject: messages[0]?.subject ?? "",
    messages,
    lastMessageAt: messages.at(-1)?.date ?? new Date(0).toISOString(),
    unread: messages.some((message) => message.labelIds.includes("UNREAD")),
  };
}

export async function listRecentThreads(opts?: { maxResults?: number; query?: string }): Promise<MailThread[]> {
  const limit = Math.floor(opts?.maxResults ?? 20);
  if (!Number.isFinite(limit) || limit <= 0) return [];
  const api = await getGmail();
  const threads: MailThread[] = [];
  let pageToken: string | undefined;
  do {
    const { data } = await api.users.threads.list({
      userId, q: opts?.query, maxResults: Math.min(10, limit - threads.length), pageToken,
    });
    const ids = (data.threads ?? []).flatMap(({ id }) => id ? [id] : []);
    threads.push(...await Promise.all(ids.map((id) => readThread(api, id))));
    pageToken = data.nextPageToken ?? undefined;
  } while (threads.length < limit && pageToken);
  return threads.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
}

export async function getThread(threadId: string): Promise<MailThread> {
  return readThread(await getGmail(), threadId);
}

/** Uses Gmail search syntax and returns threads with their messages populated. */
export async function searchThreads(query: string, max?: number): Promise<MailThread[]> {
  return listRecentThreads({ query, maxResults: max });
}

function checkedHeader(value: string): string {
  if (Array.from(value).some((char) => (char < " " && char !== "\t") || char === "\x7f")) {
    throw new Error("Invalid reply header");
  }
  return value.trim();
}

function mailbox(value: string): string {
  const address = checkedHeader(value);
  if (!mailboxPattern.test(address) || /[^!-~]/.test(address) || address.length > 254) {
    throw new Error("Invalid reply email address");
  }
  return address;
}

function subjectHeader(value: string): string {
  const clean = checkedHeader(value);
  const subject = /^re\s*:/i.test(clean) ? clean : `Re: ${clean}`.trimEnd();
  if (!/[^\t -~]/.test(subject) && subject.length <= 900) return subject;

  // RFC 2047 encoded words cannot split a UTF-8 character and must fit in 75 bytes.
  const words: string[] = [];
  let chunk = "";
  for (const char of subject) {
    if (Buffer.byteLength(chunk + char) > 42) {
      words.push(`=?UTF-8?B?${Buffer.from(chunk).toString("base64")}?=`);
      chunk = "";
    }
    chunk += char;
  }
  words.push(`=?UTF-8?B?${Buffer.from(chunk).toString("base64")}?=`);
  return words.join("\r\n ");
}

/** Builds a base64url-encoded RFC 2822 reply without sending it. */
export function buildReplyRaw(p: {
  from: string; to: string[]; cc?: string[]; subject: string; body: string;
  messageId: string; references?: string; date: Date;
}): string {
  if (!p.to.length) throw new Error("A reply needs a recipient");
  const parent = checkedHeader(p.messageId);
  if (parent.match(messageIdPattern)?.[0] !== parent || !/^[!-~]+$/.test(parent) || parent.length > 980) {
    throw new Error("The original message has no valid Message-ID");
  }
  const references = (p.references?.match(messageIdPattern) ?? [])
    .filter((id) => id !== parent && /^[!-~]+$/.test(id) && id.length <= 980);
  references.push(parent);
  const headers = [
    `From: ${mailbox(p.from)}`,
    `To: ${p.to.map(mailbox).join(",\r\n ")}`,
    ...(p.cc?.length ? [`Cc: ${p.cc.map(mailbox).join(",\r\n ")}`] : []),
    `Date: ${p.date.toUTCString().replace(/GMT$/, "+0000")}`,
    `Subject: ${subjectHeader(p.subject)}`,
    `In-Reply-To: ${parent}`,
    `References: ${references.join(references.join(" ").length <= 66 ? " " : "\r\n ")}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
  ];
  const body = Buffer.from(p.body.replace(/\r\n|\r|\n/g, "\r\n")).toString("base64");
  const wrapped = body.match(/.{1,76}/g)?.join("\r\n") ?? "";
  return Buffer.from(`${headers.join("\r\n")}\r\n\r\n${wrapped}`).toString("base64url");
}

/** Sends a properly threaded reply and returns the sent Gmail message ID. */
export async function sendReply(p: {
  threadId: string; to: string[]; cc?: string[]; subject: string; body: string; inReplyToMessageId: string;
}): Promise<string> {
  const api = await getGmail();
  const [{ data: thread }, { data: profile }] = await Promise.all([
    api.users.threads.get({
      userId, id: p.threadId, format: "metadata",
      metadataHeaders: ["Message-ID", "References", "In-Reply-To", "Subject"],
    }),
    api.users.getProfile({ userId }),
  ]);
  const parent = thread.messages?.find(({ id, payload }) =>
    id === p.inReplyToMessageId || header(payload, "message-id") === p.inReplyToMessageId);
  if (!parent || !profile.emailAddress) throw new Error("Could not resolve reply sender or original message");
  const references = header(parent.payload, "references");
  const inReplyTo = header(parent.payload, "in-reply-to").match(messageIdPattern);
  const raw = buildReplyRaw({
    ...p,
    from: profile.emailAddress,
    subject: decodeHeader(header(parent.payload, "subject")) || p.subject,
    messageId: header(parent.payload, "message-id"),
    references: references || (inReplyTo?.length === 1 ? inReplyTo[0] : undefined),
    date: new Date(),
  });
  const { data } = await api.users.messages.send({ userId, requestBody: { raw, threadId: p.threadId } });
  if (!data.id) throw new Error("Gmail did not return a sent message ID");
  return data.id;
}

/** Adds the handled label to the thread and removes UNREAD. */
export async function markHandled(threadId: string): Promise<void> {
  const api = await getGmail();
  const findLabel = async () => {
    const { data } = await api.users.labels.list({ userId });
    return data.labels?.find(({ name }) => name === handledLabel)?.id;
  };
  let labelId = await findLabel();
  if (!labelId) {
    try {
      const { data } = await api.users.labels.create({ userId, requestBody: { name: handledLabel } });
      labelId = data.id;
    } catch (error) {
      // Another request may have created the label after the list call.
      if ((error as { response?: { status?: number } })?.response?.status !== 409) throw error;
      labelId = await findLabel();
      if (!labelId) throw error;
    }
  }
  if (!labelId) throw new Error("Gmail did not return the handled label ID");
  await api.users.threads.modify({
    userId, id: threadId, requestBody: { addLabelIds: [labelId], removeLabelIds: ["UNREAD"] },
  });
}

const crlf = (s: string) => s.replace(/\r\n|\r|\n/g, "\r\n");
const b64 = (s: string) => (Buffer.from(s).toString("base64").match(/.{1,76}/g) ?? []).join("\r\n");

/**
 * Sends an HTML + plain-text newsletter to the connected Gmail account itself.
 * There is deliberately no recipient parameter: the address always comes from Gmail's own profile.
 */
export async function sendNewsletterToSelf(p: { subject: string; html: string; text: string }): Promise<{ id: string; to: string }> {
  const api = await getGmail();
  const { data: profile } = await api.users.getProfile({ userId });
  const to = profile.emailAddress;
  if (!to || !mailboxPattern.test(to)) throw new Error("Could not determine your own Gmail address");
  const subject = p.subject.replace(/[\r\n]+/g, " ").trim();
  const words = `=?UTF-8?B?${Buffer.from(subject).toString("base64")}?=`;
  const boundary = `divina-${Date.now().toString(36)}`;
  const raw = [
    `From: ${to}`, `To: ${to}`, `Subject: ${words}`, `Date: ${new Date().toUTCString().replace(/GMT$/, "+0000")}`,
    "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${boundary}"`, "",
    `--${boundary}`, 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(crlf(p.text)),
    `--${boundary}`, 'Content-Type: text/html; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(crlf(p.html)),
    `--${boundary}--`, "",
  ].join("\r\n");
  const { data } = await api.users.messages.send({ userId, requestBody: { raw: Buffer.from(raw).toString("base64url") } });
  if (!data.id) throw new Error("Gmail did not return a sent message ID");
  return { id: data.id, to };
}
