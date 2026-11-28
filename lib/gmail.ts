// OWNER: gmail worker. Replace stubs; keep exported signatures.
import type { MailThread } from "./types";
export async function listRecentThreads(opts?: { maxResults?: number; query?: string }): Promise<MailThread[]> { throw new Error("not implemented"); }
export async function getThread(threadId: string): Promise<MailThread> { throw new Error("not implemented"); }
/** Gmail search syntax, e.g. "from:a@b.com OR to:a@b.com". Returns thread summaries with messages populated. */
export async function searchThreads(query: string, max?: number): Promise<MailThread[]> { throw new Error("not implemented"); }
/** Sends a properly threaded reply (In-Reply-To/References, Re: subject). Returns sent message id. */
export async function sendReply(p: { threadId: string; to: string[]; cc?: string[]; subject: string; body: string; inReplyToMessageId: string }): Promise<string> { throw new Error("not implemented"); }
/** Adds a "Divina/Handled" label (create if missing) and removes UNREAD. */
export async function markHandled(threadId: string): Promise<void> { throw new Error("not implemented"); }
