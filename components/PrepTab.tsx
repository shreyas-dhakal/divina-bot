"use client";
import { CalendarClock, RefreshCw, Video } from "lucide-react";
import type { MeetingBrief } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import { DivinaMini } from "./DivinaLoader";
import { fmtTime } from "./api";
import { ContactCard } from "./ContactCard";

const List = ({ title, items }: { title: string; items: string[] }) => items.length > 0 && (
  <div>
    <h4 className="mb-1 text-sm font-medium">{title}</h4>
    <ul className="list-disc space-y-1 pl-5 text-sm">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
  </div>
);

/** The brief's content, without a title bar. Used inline under a calendar event and inside BriefCard. */
export function BriefBody({ b }: { b: MeetingBrief }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">{b.purpose}</p>
      <List title="Agenda" items={b.agenda} />
      <List title="Talking points" items={b.talkingPoints} />
      <List title="Open items" items={b.openItems} />
      {b.relatedThreads.length > 0 && <List title="Related threads" items={b.relatedThreads.map((t) => `${t.subject} — ${t.gist}`)} />}
      {b.attendees.length > 0 && <>
        <Separator />
        <div className="flex flex-col gap-2"><h4 className="text-sm font-medium">People</h4><div className="grid gap-3 sm:grid-cols-2">{b.attendees.map((p) => <ContactCard key={p.email} p={p} />)}</div></div>
      </>}
    </div>
  );
}

export function BriefCard({ b }: { b: MeetingBrief }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{b.title}</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-2">
          {fmtTime(b.start)}
          {b.meetLink && <a href={b.meetLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><Video className="size-3.5" />Join</a>}
        </CardDescription>
      </CardHeader>
      <CardContent><BriefBody b={b} /></CardContent>
    </Card>
  );
}

export function PrepTab({ briefs, busy, ready, onRefresh }: {
  briefs: MeetingBrief[]; busy: boolean; ready: boolean; onRefresh: () => void;
}) {
  const refresh = (
    <Button variant="outline" size="sm" onClick={onRefresh} disabled={busy || !ready}>
      {busy ? <DivinaMini /> : <RefreshCw />} Prepare next 48h
    </Button>
  );
  if (!briefs.length) return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon"><CalendarClock /></EmptyMedia>
        <EmptyTitle>No briefs yet</EmptyTitle>
        <EmptyDescription>{ready ? "Divina can prep your meetings in the next 48 hours, or open any event in the agenda and tap Meeting prep." : "Connect Google and pick an AI provider in Settings to get meeting briefs."}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>{refresh}</EmptyContent>
    </Empty>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">{refresh}</div>
      {briefs.map((b) => <BriefCard key={b.eventId} b={b} />)}
    </div>
  );
}
