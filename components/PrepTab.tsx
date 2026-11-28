"use client";
import { ExternalLink, Loader2, RefreshCw, Video } from "lucide-react";
import type { AttendeeProfile, MeetingBrief } from "@/lib/types";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { fmtTime } from "./api";

const List = ({ title, items }: { title: string; items: string[] }) => items.length > 0 && (
  <div>
    <h4 className="mb-1 text-sm font-medium">{title}</h4>
    <ul className="list-disc space-y-1 pl-5 text-sm">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
  </div>
);

function Attendee({ p }: { p: AttendeeProfile }) {
  const label = p.name ?? p.email;
  return (
    <div className="flex gap-3">
      <Avatar><AvatarFallback>{label.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{label}</span>
          {(p.role || p.company) && <span className="text-muted-foreground">{[p.role, p.company].filter(Boolean).join(" · ")}</span>}
          <Badge variant="outline">{p.confidence} confidence</Badge>
        </div>
        <p>{p.summary}</p>
        {p.webFindings.length > 0 && (
          <ul className="space-y-0.5">
            {p.webFindings.map((w) => (
              <li key={w.url}>
                <a href={w.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">
                  {w.title}<ExternalLink className="size-3" />
                </a>
              </li>
            ))}
          </ul>
        )}
        {p.emailHistory.length > 0 && (
          <Collapsible>
            <CollapsibleTrigger render={<Button variant="link" size="xs" className="h-auto p-0" />}>Email history ({p.emailHistory.length})</CollapsibleTrigger>
            <CollapsibleContent><ul className="list-disc space-y-1 pl-5 text-muted-foreground">{p.emailHistory.map((h, i) => <li key={i}>{h}</li>)}</ul></CollapsibleContent>
          </Collapsible>
        )}
      </div>
    </div>
  );
}

export function PrepTab({ briefs, busy, ready, onRefresh }: {
  briefs: MeetingBrief[]; busy: boolean; ready: boolean; onRefresh: () => void;
}) {
  const refresh = (
    <Button variant="outline" size="sm" onClick={onRefresh} disabled={busy || !ready}>
      {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Prepare next 48h
    </Button>
  );
  if (!briefs.length) return (
    <Card><CardContent className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
      <p>{ready ? "No briefs yet. Divina can prep your meetings in the next 48 hours." : "Connect Google and pick an AI provider in Settings to get meeting briefs."}</p>
      {refresh}
    </CardContent></Card>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">{refresh}</div>
      {briefs.map((b) => (
        <Card key={b.eventId}>
          <CardHeader>
            <CardTitle>{b.title}</CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-2">
              {fmtTime(b.start)}
              {b.meetLink && <a href={b.meetLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><Video className="size-3.5" />Join</a>}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm">{b.purpose}</p>
            <List title="Agenda" items={b.agenda} />
            <List title="Talking points" items={b.talkingPoints} />
            <List title="Open items" items={b.openItems} />
            {b.relatedThreads.length > 0 && <List title="Related threads" items={b.relatedThreads.map((t) => `${t.subject} — ${t.gist}`)} />}
            {b.attendees.length > 0 && <>
              <Separator />
              <div className="flex flex-col gap-4">{b.attendees.map((p) => <Attendee key={p.email} p={p} />)}</div>
            </>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
