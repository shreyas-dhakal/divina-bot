"use client";
import { useState } from "react";
import { ChevronUp, MapPin, RefreshCw, Sparkles, Video } from "lucide-react";
import type { CalEvent, MeetingBrief } from "@/lib/types";
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { api } from "@/components/api";
import { useActivity } from "@/components/activity";
import { DivinaMini, DivinaWorking } from "@/components/DivinaLoader";
import { AttendeeAvatars } from "@/components/AttendeeAvatars";
import { timeRange } from "@/components/events-util";
import { BriefBody } from "@/components/PrepTab";

/** One calendar event. "Meeting prep" expands the brief, with contact cards, right here under the event. */
export function EventRow({ e }: { e: CalEvent }) {
  const activity = useActivity();
  const [open, setOpen] = useState(false);
  const [brief, setBrief] = useState<MeetingBrief | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Use a stored brief if there is one (unless regenerating), otherwise generate it. */
  const load = async (regenerate = false) => {
    setError(null); setBusy(true);
    const end = activity.begin();
    try {
      let b: MeetingBrief | undefined;
      if (!regenerate) b = (await api<{ items: MeetingBrief[] }>("/api/briefs")).items.find((x) => x.eventId === e.id);
      if (!b) b = (await api<{ items: MeetingBrief[] }>("/api/briefs", { eventId: e.id })).items.find((x) => x.eventId === e.id);
      if (!b) throw new Error("No brief was produced for this meeting.");
      setBrief(b);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); end(); }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !brief && !busy) void load();
  };

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{e.title}</CardTitle>
        <CardDescription className="flex flex-col gap-1">
          <span>{timeRange(e)}</span>
          {e.location && <span className="flex items-center gap-1"><MapPin className="size-3" />{e.location}</span>}
          {e.meetLink && <a href={e.meetLink} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-primary underline-offset-2 hover:underline"><Video className="size-3" />Join meeting</a>}
        </CardDescription>
        <CardAction><AttendeeAvatars attendees={e.attendees} profiles={brief?.attendees} /></CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
          <Button size="sm" variant={open ? "secondary" : "outline"} className="self-start" aria-expanded={open} onClick={toggle}>
            {open ? <ChevronUp /> : <Sparkles />} {open ? "Hide prep" : "Meeting prep"}
          </Button>
          {open && <>
            <Separator />
            {busy && !brief && (
              <DivinaWorking messages={["Reading your emails with these people…", "Looking everyone up on the web…", "Writing your brief…"]} />
            )}
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
                <AlertAction><Button size="xs" variant="outline" onClick={() => void load(true)}>Try again</Button></AlertAction>
              </Alert>
            )}
            {brief && <>
              <BriefBody b={brief} />
              <Button size="sm" variant="ghost" className="self-start" disabled={busy} onClick={() => void load(true)}>
                {busy ? <DivinaMini /> : <RefreshCw />} Regenerate
              </Button>
            </>}
          </>}
      </CardContent>
    </Card>
  );
}
