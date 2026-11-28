// OWNER: calendar worker. Replace stubs; keep exported signatures.
import type { CalEvent, MeetingProposal, Slot } from "./types";
export async function listEvents(fromISO: string, toISO: string): Promise<CalEvent[]> { throw new Error("not implemented"); }
export async function getBusy(fromISO: string, toISO: string): Promise<Slot[]> { throw new Error("not implemented"); }
export async function findFreeSlots(p: { fromISO: string; toISO: string; durationMin: number; workStartHour?: number; workEndHour?: number; max?: number }): Promise<Slot[]> { throw new Error("not implemented"); }
/** Creates event, invites attendees, adds Google Meet link when addMeet. Returns the created event. */
export async function createEvent(p: MeetingProposal): Promise<CalEvent> { throw new Error("not implemented"); }
