"use client";
import { useEffect, useMemo, useState } from "react";
import type { CalEvent } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/components/api";
import { groupByDay } from "@/components/events-util";

/** Always-visible month calendar. Days with events are highlighted; picking a day shows it in the agenda. */
export function SidebarCalendar({ ready, selected, onSelect }: {
  ready: boolean; selected: Date | null; onSelect: (d: Date) => void;
}) {
  const [month, setMonth] = useState<Date | undefined>(undefined);
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Start on the selected day's month once it is known (the clock is read after mount).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (!month && selected) setMonth(selected); }, [month, selected]);

  const mKey = month ? `${month.getFullYear()}-${month.getMonth()}` : "";
  useEffect(() => {
    if (!ready || !month) return;
    let stale = false;
    // Fetch the visible grid (month plus leading/trailing weeks).
    const from = new Date(month.getFullYear(), month.getMonth(), -7);
    const to = new Date(month.getFullYear(), month.getMonth() + 1, 8);
    api<{ items: CalEvent[] }>(`/api/events?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`)
      .then((d) => { if (!stale) { setEvents(d.items); setError(null); } })
      .catch((e: Error) => { if (!stale) setError(e.message); });
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mKey, ready]);

  const eventDates = useMemo(
    () => [...groupByDay(events).keys()].map((k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m, d); }),
    [events],
  );

  // DayPicker reads the clock itself, so render it only on the client once the date is known.
  if (!selected || !month) return <Skeleton className="h-[19rem] w-full rounded-lg" />;

  return (
    <div className="flex flex-col gap-2">
      <Calendar
        mode="single"
        selected={selected}
        onSelect={(d) => d && onSelect(d)}
        month={month}
        onMonthChange={setMonth}
        modifiers={{ hasEvent: eventDates }}
        modifiersClassNames={{ hasEvent: "[&>button]:bg-primary/15 [&>button]:font-semibold [&>button]:ring-1 [&>button]:ring-primary/40" }}
        className="w-full rounded-lg border bg-card [--cell-size:--spacing(9)]"
      />
      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="outline" onClick={() => { const t = new Date(); onSelect(t); setMonth(t); }}>Today</Button>
        {!ready ? <span className="text-xs text-muted-foreground">Connect Google to see events</span>
          : error ? <span role="alert" className="text-xs text-destructive">Couldn&apos;t load events</span>
          : <span className="text-xs text-muted-foreground">Highlighted days have events</span>}
      </div>
    </div>
  );
}
