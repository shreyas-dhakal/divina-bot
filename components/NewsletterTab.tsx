"use client";
import { useCallback, useEffect, useState } from "react";
import { Mail, OctagonX, Play, Send } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, fmtTime, type NewsletterData } from "./api";

/** Autopilot: Divina reads your mail and calendar on her own, preps your meetings and emails you a newsletter. */
export function NewsletterTab({ ready }: { ready: boolean }) {
  const [n, setN] = useState<NewsletterData | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => api<NewsletterData>("/api/newsletter").then(setN).catch(() => {}), []);

  // Live view: poll the agent's state and audit trail.
  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 4000);
    return () => clearInterval(t);
  }, [refresh]);

  const act = async (action: "start" | "stop" | "run") => {
    setBusy(true);
    try {
      const r = await api<NewsletterData & { reason?: string; state?: NewsletterData }>("/api/newsletter", { action });
      if (action === "run") { toast(r.reason ?? "Done"); setN(r.state ?? null); } else setN(r);
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); void refresh(); }
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Mail className="size-4" /> Autopilot newsletter
            {n?.enabled ? <Badge>On</Badge> : <Badge variant="secondary">Off</Badge>}
            {n?.running && <Badge variant="outline">Working…</Badge>}
          </CardTitle>
          <CardDescription>
            While on, Divina reads your inbox and calendar, prepares your upcoming meetings, and emails the briefing to you once a day at 6pm. It only ever sends to your own address and never replies to anyone on its own.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          {n?.enabled
            ? <Button variant="destructive" onClick={() => void act("stop")} disabled={busy}><OctagonX /> Stop</Button>
            : <Button onClick={() => void act("start")} disabled={busy || !ready}><Play /> Start autopilot</Button>}
          <Button variant="outline" onClick={() => void act("run")} disabled={busy || !ready || n?.running}><Send /> Send one now</Button>
          {n?.lastSentAt && <span className="text-xs text-muted-foreground">Last sent {fmtTime(n.lastSentAt)}</span>}
        </CardContent>
      </Card>
      <Card size="sm">
        <CardHeader><CardTitle>What Divina did</CardTitle></CardHeader>
        <CardContent>
          {n?.log.length ? <ul className="flex flex-col gap-1.5 text-sm">{n.log.map((l, i) => (
            <li key={i} className="flex gap-2"><Badge variant={l.kind === "error" ? "destructive" : l.kind === "sent" ? "default" : "secondary"}>{l.kind}</Badge><span className="min-w-0 flex-1">{l.detail}</span><span className="shrink-0 text-xs text-muted-foreground">{fmtTime(l.at)}</span></li>
          ))}</ul> : <p className="text-sm text-muted-foreground">Nothing yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
