import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { google, type calendar_v3 } from "googleapis";
import { getAuthClient } from "./google";
import type { CalEvent, MeetingProposal, Slot } from "./types";

const primary = "primary";

async function getCalendar() {
  return google.calendar({ version: "v3", auth: await getAuthClient() });
}

function toCalEvent(event: calendar_v3.Schema$Event): CalEvent | undefined {
  const start = event.start?.dateTime ?? event.start?.date;
  const end = event.end?.dateTime ?? event.end?.date;
  if (!event.id || !start || !end) return;

  return {
    id: event.id,
    title: event.summary ?? "Untitled event",
    start,
    end,
    isAllDay: !!event.start?.date,
    attendees: (event.attendees ?? []).flatMap((attendee) => attendee.email ? [{
      email: attendee.email,
      name: attendee.displayName ?? undefined,
      responseStatus: attendee.responseStatus ?? undefined,
      self: attendee.self ?? undefined,
    }] : []),
    organizer: event.organizer?.email ? {
      email: event.organizer.email,
      name: event.organizer.displayName ?? undefined,
    } : undefined,
    description: event.description ?? undefined,
    location: event.location ?? undefined,
    meetLink: event.hangoutLink ?? (event.conferenceData?.conferenceSolution?.key?.type === "hangoutsMeet"
      ? event.conferenceData.entryPoints?.find((entry) => entry.entryPointType === "video")?.uri ?? undefined
      : undefined),
    htmlLink: event.htmlLink ?? undefined,
  };
}

export async function listEvents(fromISO: string, toISO: string): Promise<CalEvent[]> {
  const calendar = await getCalendar();
  const events: CalEvent[] = [];
  let pageToken: string | undefined;
  do {
    const { data } = await calendar.events.list({
      calendarId: primary, timeMin: fromISO, timeMax: toISO, singleEvents: true,
      orderBy: "startTime", pageToken,
    });
    for (const event of data.items ?? []) {
      const normalized = toCalEvent(event);
      if (normalized) events.push(normalized);
    }
    pageToken = data.nextPageToken ?? undefined;
  } while (pageToken);
  return events;
}

async function queryBusy(calendar: calendar_v3.Calendar, fromISO: string, toISO: string): Promise<Slot[]> {
  const { data } = await calendar.freebusy.query({
    requestBody: { timeMin: fromISO, timeMax: toISO, items: [{ id: primary }] },
  });
  const calendars = data.calendars ?? {};
  // Google can key the single result by the resolved primary calendar ID.
  const result = calendars[primary] ?? Object.values(calendars)[0];
  if (!result || result.errors?.length) {
    throw new Error("Google Calendar did not return primary calendar availability");
  }
  return (result.busy ?? []).map(({ start, end }) => {
    if (!start || !end) throw new Error("Google Calendar returned an incomplete busy interval");
    return { start, end };
  });
}

export async function getBusy(fromISO: string, toISO: string): Promise<Slot[]> {
  return queryBusy(await getCalendar(), fromISO, toISO);
}

type FreeSlotOptions = {
  timeZone: string;
  workStartHour?: number;
  workEndHour?: number;
  max?: number;
};

type FindFreeSlotsParams = Omit<FreeSlotOptions, "timeZone"> & {
  fromISO: string;
  toISO: string;
  durationMin: number;
};

export async function findFreeSlots({ fromISO, toISO, durationMin, ...opts }: FindFreeSlotsParams): Promise<Slot[]> {
  const calendar = await getCalendar();
  const [{ data }, busy] = await Promise.all([
    calendar.calendars.get({ calendarId: primary, fields: "timeZone" }),
    queryBusy(calendar, fromISO, toISO),
  ]);
  if (!data.timeZone) throw new Error("Google Calendar did not return the primary calendar time zone");
  return computeFreeSlots(busy, fromISO, toISO, durationMin, { ...opts, timeZone: data.timeZone });
}

/** Creates an event and invites its attendees. Google may provision the Meet link asynchronously. */
export async function createEvent(p: MeetingProposal): Promise<CalEvent> {
  const calendar = await getCalendar();
  const { data } = await calendar.events.insert({
    calendarId: primary,
    sendUpdates: "all",
    conferenceDataVersion: 1,
    requestBody: {
      summary: p.title,
      start: { dateTime: p.start },
      end: { dateTime: p.end },
      attendees: p.attendees.map((email) => ({ email })),
      description: p.description,
      conferenceData: p.addMeet ? {
        createRequest: {
          requestId: randomUUID(),
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      } : undefined,
    },
  });
  const event = toCalEvent(data);
  if (!event) throw new Error("Google Calendar returned an incomplete created event");
  return event;
}

/** Returns the earliest eligible starts, with half-open intervals for both slots and busy times. */
export function computeFreeSlots(
  busy: readonly Slot[], fromISO: string, toISO: string, durationMin: number, opts: FreeSlotOptions,
): Slot[] {
  const { timeZone, workStartHour = 9, workEndHour = 17, max = 5 } = opts;
  const from = Date.parse(fromISO);
  const to = Date.parse(toISO);
  const minuteMs = 60_000;
  const duration = durationMin * minuteMs;
  if (!Number.isFinite(from) || !Number.isFinite(to) || !Number.isFinite(duration) || duration <= 0 ||
      !(max >= 1) || !Number.isInteger(workStartHour) || !Number.isInteger(workEndHour) ||
      workStartHour < 0 || workEndHour > 24 || workStartHour >= workEndHour) return [];

  const local = new Intl.DateTimeFormat("en-GB", {
    timeZone, weekday: "short", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  function localTime(instant: number) {
    const parts = Object.fromEntries(local.formatToParts(instant).map(({ type, value }) => [type, value]));
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`, weekday: parts.weekday,
      hour: Number(parts.hour), minute: Number(parts.minute),
    };
  }

  const blocked = busy.map(({ start, end }) => {
    const interval = { start: Date.parse(start), end: Date.parse(end) };
    if (!Number.isFinite(interval.start) || !Number.isFinite(interval.end) || interval.end < interval.start) {
      throw new Error("Invalid busy interval");
    }
    return interval;
  }).filter(({ start, end }) => start < end).sort((a, b) => a.start - b.start);

  const slots: Slot[] = [];
  let busyIndex = 0;
  let start = Math.ceil(from / minuteMs) * minuteMs;
  while (start + duration <= to && slots.length < Math.floor(max)) {
    const localStart = localTime(start);
    const gridRemainder = localStart.minute % 15;
    const candidate = start;
    start += (15 - gridRemainder) * minuteMs;
    if (gridRemainder || localStart.weekday === "Sat" || localStart.weekday === "Sun" ||
        localStart.hour < workStartHour || localStart.hour >= workEndHour) continue;

    const end = candidate + duration;
    // The last instant may precede the closing boundary by just one millisecond.
    const localLast = localTime(end - 1);
    if (localLast.date !== localStart.date || localLast.hour < workStartHour || localLast.hour >= workEndHour) continue;

    while (blocked[busyIndex]?.end <= candidate) busyIndex++;
    if (blocked[busyIndex]?.start < end) continue;
    slots.push({ start: new Date(candidate).toISOString(), end: new Date(end).toISOString() });
  }
  return slots;
}

// Run the pure slot tests with: npx tsx lib/calendar.ts
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  void (async () => {
    const deepStrictEqual: typeof import("node:assert/strict").deepStrictEqual =
      (await import("node:assert/strict")).deepStrictEqual;
    const { test } = await import("node:test");
    const utc = { timeZone: "UTC" };
    const iso = (time: string) => `2026-11-30T${time}:00.000Z`;
    const slot = (start: string, end: string) => ({ start: iso(start), end: iso(end) });

    test("excludes overlapping busy intervals in any order", () => {
      const busy = [slot("09:45", "10:30"), slot("09:00", "10:00")];
      deepStrictEqual(computeFreeSlots(busy, iso("09:00"), iso("11:00"), 30, utc), [
        slot("10:30", "11:00"),
      ]);
    });

    test("allows a slot to touch a busy interval but finds no gap between adjacent intervals", () => {
      const busy = [slot("09:30", "10:00"), slot("10:00", "10:30")];
      deepStrictEqual(computeFreeSlots(busy, iso("09:00"), iso("11:00"), 30, utc), [
        slot("09:00", "09:30"), slot("10:30", "11:00"),
      ]);
    });

    test("skips calendar-local weekends across a daylight-saving transition", () => {
      deepStrictEqual(computeFreeSlots([], "2026-03-06T21:30:00Z", "2026-03-09T14:00:00Z", 30, {
        timeZone: "America/New_York",
      }), [
        { start: "2026-03-06T21:30:00.000Z", end: "2026-03-06T22:00:00.000Z" },
        { start: "2026-03-09T13:00:00.000Z", end: "2026-03-09T13:30:00.000Z" },
        { start: "2026-03-09T13:15:00.000Z", end: "2026-03-09T13:45:00.000Z" },
        { start: "2026-03-09T13:30:00.000Z", end: "2026-03-09T14:00:00.000Z" },
      ]);
    });

    test("uses calendar-local work hours and includes an exact closing-time end", () => {
      const adelaide = { timeZone: "Australia/Adelaide" };
      deepStrictEqual(computeFreeSlots([], "2026-11-29T22:00:00Z", "2026-11-29T23:00:00Z", 30, adelaide), [
        { start: "2026-11-29T22:30:00.000Z", end: "2026-11-29T23:00:00.000Z" },
      ]);
      deepStrictEqual(computeFreeSlots([], iso("06:00"), iso("07:00"), 30, adelaide), [slot("06:00", "06:30")]);
    });

    test("rounds a partial grid start up and respects custom hours, range end, and max", () => {
      const busy: Slot[] = [];
      const opts = { ...utc, workStartHour: 10, workEndHour: 12 };
      deepStrictEqual(computeFreeSlots(busy, iso("09:00"), iso("10:30"), 30, opts), [slot("10:00", "10:30")]);
      deepStrictEqual(computeFreeSlots(busy, iso("10:01"), iso("12:30"), 30, { ...opts, max: 2 }), [
        slot("10:15", "10:45"), slot("10:30", "11:00"),
      ]);
      deepStrictEqual(computeFreeSlots(busy, iso("11:46"), iso("12:30"), 30, opts), []);
      deepStrictEqual(computeFreeSlots(busy, iso("10:00"), iso("10:29"), 30, opts), []);
      deepStrictEqual(computeFreeSlots(busy, iso("10:00"), iso("10:30"), 30, { ...opts, max: 0 }), []);
    });
  })();
}
