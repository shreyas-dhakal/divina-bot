import { z } from "zod";
import { createEvent } from "../../../lib/calendar";
import { markHandled, sendReply } from "../../../lib/gmail";
import { getState, patchState } from "../../../lib/store";
import type { TriageItem } from "../../../lib/types";

const dateTime = z.iso.datetime({ offset: true });
const proposalSchema = z.object({
  title: z.string().trim().min(1),
  start: dateTime,
  end: dateTime,
  attendees: z.array(z.email()),
  description: z.string().optional(),
  addMeet: z.boolean(),
}).refine(({ start, end }) => Date.parse(end) > Date.parse(start), {
  path: ["end"], message: "Meeting end must be after its start",
});
const actionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("approve"), threadId: z.string().trim().min(1),
    draftReply: z.string().optional(), proposal: proposalSchema.optional() }),
  z.object({ kind: z.literal("dismiss"), threadId: z.string().trim().min(1) }),
]);
const inFlight = new Set<string>();

function fail(error: string, status: number, item?: TriageItem): Response {
  return Response.json({ ok: false, error, item }, { status });
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  if (origin && origin !== `${url.protocol}//${host}`) return fail("Origin not allowed", 403);

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0].message, 400);

  const action = parsed.data;
  const { threadId } = action;
  if (inFlight.has(threadId)) return fail("An action is already in progress for this thread", 409);
  inFlight.add(threadId);

  try {
    const state = await getState();
    const item = state.triage?.items.find((entry) => entry.threadId === threadId);
    if (!item) return fail("Triage item not found", 404);
    const { lastMessageId } = item;
    if (item.status === "approved" || item.status === "dismissed") {
      return fail(`Triage item is already ${item.status}`, 409, item);
    }

    async function save(update: Partial<TriageItem>): Promise<TriageItem> {
      let saved!: TriageItem;
      await patchState(({ triage }) => {
        const current = triage?.items.find((entry) => entry.threadId === threadId);
        if (!triage || !current || current.lastMessageId !== lastMessageId) {
          throw new Error("The triage item changed during this action");
        }
        saved = { ...current, ...update };
        return { triage: { ...triage, items: triage.items.map((entry) => entry === current ? saved : entry) } };
      });
      return saved;
    }

    if (action.kind === "dismiss") {
      const dismissed = await save({ status: "dismissed", handledAt: new Date().toISOString(), error: undefined });
      return Response.json({ ok: true, item: dismissed });
    }

    const approval = { ...item.approval };
    const draftReply = approval.replyId ? item.draftReply : action.draftReply ?? item.draftReply;
    const proposal = approval.eventId ? item.proposal : action.proposal;
    try {
      if (proposal && !approval.eventId) {
        approval.eventId = (await createEvent(proposal)).id;
        await save({ approval, proposal });
      }
      if (!approval.replyId && draftReply?.trim()) {
        approval.replyId = await sendReply({ threadId, to: [item.from.email], subject: item.subject,
          body: draftReply, inReplyToMessageId: lastMessageId });
        await save({ approval, draftReply });
      }
      await markHandled(threadId);
      const approved = await save({ status: "approved", handledAt: new Date().toISOString(),
        error: undefined, draftReply, proposal });
      return Response.json({ ok: true, item: approved });
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : "Approval failed";
      const failed = await save({ status: "failed", error, approval, draftReply, proposal: proposal ?? item.proposal });
      return fail(error, 500, failed);
    }
  } catch (cause) {
    return fail(cause instanceof Error ? cause.message : "Action failed", 500);
  } finally {
    inFlight.delete(threadId);
  }
}
