"use client";
import { useEffect, useMemo, useState } from "react";
import type { CalEvent } from "@/lib/types";
import { CalendarOff } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { DivinaWorking } from "@/components/DivinaLoader";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "@/components/api";
import { dayKey, groupByDay } from "@/components/events-util";
import { EventRow } from "@/components/EventRow";

export type Range = "day" | "week" | "month";
const SPAN: Record<Range, number> = { day: 1, week: 7, month: 30 };
const LABEL: Record<Range, string> = { day: "Day", week: "Next 7 days", month: "Next 30 days" };

const dayTitle = (d: Date, today: Date) => {
  const diff = Math.round((+new Date(d.getFullYear(), d.getMonth(), d.getDate()) - +new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5);
  const date = d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
  return diff === 0 ? `Today · ${date}` : diff === 1 ? `Tomorrow · ${date}` : date;
};

/**
 * One event-first window. "Day" shows the date picked in the calendar; "7 days" and "30 days"
 * roll forward from `anchor` (today) and do not follow the calendar. Days with no events are left out.
 */
export function Agenda({ ready, anchor, selected, range, onRange }: {
  ready: boolean; anchor: Date | null; selected: Date | null; range: Range; onRange: (r: Range) => void;
}) {
  const [events, setEvents] = useState<CalEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Clock read after mount: new Date() during render is not allowed with cacheComponents.
  const [today, setToday] = useState<Date | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setToday(new Date()); }, []);

  const start = range === "day" ? selected : anchor;
  const days = useMemo(() => {
    if (!start) return [];
    return Array.from({ length: SPAN[range] }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [start, range]);
  const startMs = days[0]?.getTime();

  useEffect(() => {
    if (!ready || !days.length) return;
    let stale = false;
    const last = days[days.length - 1];
    const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEvents(null);
    api<{ items: CalEvent[] }>(`/api/events?from=${encodeURIComponent(days[0].toISOString())}&to=${encodeURIComponent(to.toISOString())}`)
      .then((d) => { if (!stale) { setEvents(d.items); setError(null); } })
      .catch((e: Error) => { if (!stale) setError(e.message); });
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, startMs, range]);

  const byDay = useMemo(() => groupByDay(events ?? []), [events]);
  const withEvents = days.filter((d) => byDay.has(dayKey(d)));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {range === "day" && selected ? selected.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }) : "Coming up"}
        </h2>
        <ToggleGroup variant="outline" size="sm" value={[range]} onValueChange={(v) => { if (v[0]) onRange(v[0] as Range); }} aria-label="Agenda range">
          {(Object.keys(SPAN) as Range[]).map((r) => <ToggleGroupItem key={r} value={r}>{LABEL[r]}</ToggleGroupItem>)}
        </ToggleGroup>
      </div>

      {!ready ? <p className="text-sm text-muted-foreground">Connect Google to see your events.</p>
        : error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
        : !events || !days.length ? <DivinaWorking messages={["Checking your calendar…"]} />
        : withEvents.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon"><CalendarOff /></EmptyMedia>
              <EmptyTitle>{range === "day" ? "Nothing scheduled this day" : "Nothing scheduled in this range"}</EmptyTitle>
              <EmptyDescription>Enjoy the quiet!</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )
        : withEvents.map((d) => (
          <div key={d.toISOString()} className="flex flex-col gap-2">
            {range !== "day" && <h3 className="text-sm font-medium text-muted-foreground">{today ? dayTitle(d, today) : d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}</h3>}
            {(byDay.get(dayKey(d)) ?? []).map((e) => <EventRow key={`${e.id}-${dayKey(d)}`} e={e} />)}
          </div>
        ))}
    </section>
  );
}
