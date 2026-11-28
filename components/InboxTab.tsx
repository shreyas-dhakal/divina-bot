"use client";
import { useState } from "react";
import { CalendarClock, Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import type { TriageItem } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api, fmtTime } from "./api";

const PRIORITY = { 1: ["Urgent", "destructive"], 2: ["Soon", "default"], 3: ["Low", "secondary"] } as const;
const CATEGORY: Record<TriageItem["category"], string> = {
  needs_reply: "Needs reply", meeting_request: "Meeting request", fyi: "FYI", ignore: "Ignorable",
};

function TriageCard({ item, onUpdate }: { item: TriageItem; onUpdate: (i: TriageItem) => void }) {
  const [draft, setDraft] = useState(item.draftReply ?? "");
  const [book, setBook] = useState(true);
  const [busy, setBusy] = useState<"approve" | "dismiss" | null>(null);
  const [pri, tone] = PRIORITY[item.priority];

  async function act(kind: "approve" | "dismiss") {
    setBusy(kind);
    try {
      const r = await api<{ ok: boolean; item?: TriageItem; error?: string }>("/api/actions", {
        kind, threadId: item.threadId,
        ...(kind === "approve" && { draftReply: draft || undefined, proposal: book ? item.proposal : undefined }),
      });
      if (!r.ok) throw new Error(r.error ?? "Action failed");
      onUpdate(r.item ?? { ...item, status: kind === "approve" ? "approved" : "dismissed" });
      toast.success(kind === "approve" ? "Sent!" : "Dismissed");
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(null); }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={tone}>{pri}</Badge>
          <Badge variant="outline">{CATEGORY[item.category]}</Badge>
          {item.status === "failed" && <Badge variant="destructive">Failed</Badge>}
        </div>
        <CardTitle className="mt-1">{item.subject || "(no subject)"}</CardTitle>
        <CardDescription>{item.from.name ? `${item.from.name} · ` : ""}{item.from.email}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm">{item.summary}</p>
        {item.status === "failed" && item.error && <p className="text-sm text-destructive">{item.error}</p>}
        {item.proposal && (
          <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-medium">{item.proposal.title}</div>
              <div className="text-muted-foreground">{fmtTime(item.proposal.start)} – {new Date(item.proposal.end).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}{item.proposal.addMeet && " · Google Meet"}</div>
            </div>
            <div className="flex items-center gap-2">
              <Switch id={`book-${item.threadId}`} checked={book} onCheckedChange={setBook} />
              <Label htmlFor={`book-${item.threadId}`} className="text-xs">Book it</Label>
            </div>
          </div>
        )}
        {item.draftReply !== undefined && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`draft-${item.threadId}`}>Draft reply</Label>
            <Textarea id={`draft-${item.threadId}`} rows={6} value={draft} onChange={(e) => setDraft(e.target.value)} />
          </div>
        )}
        <Collapsible>
          <CollapsibleTrigger render={<Button variant="link" size="xs" className="h-auto p-0" />}>Why this priority?</CollapsibleTrigger>
          <CollapsibleContent><p className="pt-1 text-sm text-muted-foreground">{item.reason}</p></CollapsibleContent>
        </Collapsible>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="ghost" onClick={() => act("dismiss")} disabled={busy !== null}>
          {busy === "dismiss" ? <Loader2 className="animate-spin" /> : <X />} Dismiss
        </Button>
        <Button onClick={() => act("approve")} disabled={busy !== null || (item.draftReply !== undefined && !draft.trim())}>
          {busy === "approve" ? <Loader2 className="animate-spin" /> : <Check />} {item.draftReply !== undefined ? "Approve & send" : "Approve"}
        </Button>
      </CardFooter>
    </Card>
  );
}

export function InboxTab({ items, onUpdate }: { items: TriageItem[]; onUpdate: (i: TriageItem) => void }) {
  const open = items.filter((i) => i.status === "pending" || i.status === "failed").sort((a, b) => a.priority - b.priority);
  const done = items.filter((i) => i.status === "approved" || i.status === "dismissed");
  return (
    <div className="flex flex-col gap-4">
      {open.length === 0 && (
        <Card><CardContent className="text-center text-sm text-muted-foreground">
          {items.length ? "Inbox zero — Divina has nothing waiting on you. 🎉" : "Nothing triaged yet. Divina checks for new mail every minute."}
        </CardContent></Card>
      )}
      {open.map((i) => <TriageCard key={i.threadId} item={i} onUpdate={onUpdate} />)}
      {done.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>Handled ({done.length})</CollapsibleTrigger>
          <CollapsibleContent className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
            {done.map((i) => <div key={i.threadId}>{i.status === "approved" ? "✓" : "✕"} {i.subject}</div>)}
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}
