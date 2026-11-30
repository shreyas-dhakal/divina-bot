import type { CalEvent } from "@/lib/types";

export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** All-day values are plain YYYY-MM-DD; parse as local midnight, not UTC. */
export const parseWhen = (s: string, allDay: boolean) => {
  if (!allDay) return new Date(s);
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Every local day an event touches (all-day end dates are exclusive). */
export function eventDays(e: CalEvent): Date[] {
  const s = parseWhen(e.start, e.isAllDay);
  const last = new Date(+parseWhen(e.end, e.isAllDay) - 1);
  const days: Date[] = [];
  const d = new Date(s.getFullYear(), s.getMonth(), s.getDate());
  while (d <= last && days.length < 62) { days.push(new Date(d)); d.setDate(d.getDate() + 1); }
  return days.length ? days : [new Date(s.getFullYear(), s.getMonth(), s.getDate())];
}

export const timeRange = (e: CalEvent) =>
  e.isAllDay ? "All day"
  : `${new Date(e.start).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} – ${new Date(e.end).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;

/** Group events by local day, sorted by start time. */
export function groupByDay(events: CalEvent[]): Map<string, CalEvent[]> {
  const m = new Map<string, CalEvent[]>();
  for (const e of events) for (const d of eventDays(e)) m.set(dayKey(d), [...(m.get(dayKey(d)) ?? []), e]);
  for (const list of m.values()) list.sort((a, b) => +parseWhen(a.start, a.isAllDay) - +parseWhen(b.start, b.isAllDay));
  return m;
}

/** Monday 00:00 of the week containing `d`. */
export const weekStart = (d: Date) => {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
};
