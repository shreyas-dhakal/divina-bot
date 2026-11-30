// SHARED CONTRACT. Do not change without coordinating. Additive changes only.
export interface Person { name?: string; email: string }

export interface MailMessage {
  id: string; threadId: string;
  from: Person; to: Person[]; cc: Person[];
  subject: string; date: string; // ISO
  snippet: string;
  body: string; // plain text, quoted replies stripped where possible, max ~8000 chars
  messageIdHeader: string; references?: string;
  labelIds: string[];
}
export interface MailThread {
  id: string; subject: string; messages: MailMessage[];
  lastMessageAt: string; unread: boolean;
}

export interface CalEvent {
  id: string; title: string; start: string; end: string; // ISO
  isAllDay: boolean;
  attendees: (Person & { responseStatus?: string; self?: boolean })[];
  organizer?: Person; description?: string; location?: string;
  meetLink?: string; htmlLink?: string;
}
export interface Slot { start: string; end: string }

export type TriageCategory = "needs_reply" | "meeting_request" | "fyi" | "ignore";
export interface MeetingProposal {
  title: string; start: string; end: string; // ISO
  attendees: string[]; // emails
  description?: string; addMeet: boolean;
}

export interface TriageItem {
  threadId: string; lastMessageId: string; subject: string; from: Person;
  category: TriageCategory; priority: 1 | 2 | 3; // 1 = urgent
  summary: string; reason: string;
  draftReply?: string; proposal?: MeetingProposal;
  status: "pending" | "approved" | "dismissed" | "failed";
  handledAt?: string; error?: string; triagedAt: string;
  approval?: { eventId?: string; replyId?: string };
}

export interface WebFinding { title: string; url: string; snippet: string }
export interface AttendeeProfile {
  email: string; name?: string; role?: string; company?: string;
  summary: string; emailHistory: string[]; webFindings: WebFinding[];
  confidence: "low" | "medium" | "high";
}
export interface MeetingBrief {
  eventId: string; title: string; start: string; end: string; meetLink?: string;
  purpose: string; agenda: string[]; attendees: AttendeeProfile[];
  relatedThreads: { threadId: string; subject: string; gist: string }[];
  talkingPoints: string[]; openItems: string[]; generatedAt: string;
  eventKey?: string; // prep cache key: fingerprint of the event content the brief was built from
}
export interface Digest {
  generatedAt: string; headline: string;
  needsYou: string[]; today: string[]; handled: string[];
}
