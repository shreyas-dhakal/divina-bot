"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { MeetingBrief, TriageItem } from "@/lib/types";
import Divina from "@/components/Divina";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { InboxTab } from "@/components/InboxTab";
import { TodayTab } from "@/components/TodayTab";
import { PrepTab } from "@/components/PrepTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, type BriefData, type Digest, type Status, type TriageData } from "@/components/api";

const POLL_MS = 60_000;

export default function Home() {
  const [status, setStatus] = useState<Status | null>(null);
  const [items, setItems] = useState<TriageItem[]>([]);
  const [briefs, setBriefs] = useState<MeetingBrief[]>([]);
  const [digest, setDigest] = useState<Digest | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState({ triage: false, digest: false, briefs: false });
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const ready = !!status?.google.connected && !!status.providerConfigured;
  const setB = useCallback((k: "triage" | "digest" | "briefs", v: boolean) => setBusy((b) => ({ ...b, [k]: v })), []);

  const loadStatus = useCallback(() => api<Status>("/api/status").then(setStatus).catch((e: Error) => setError(e.message)), []);

  const load = useCallback(async () => {
    await loadStatus();
    await Promise.all([
      api<TriageData>("/api/triage").then((d) => setItems(d.items)),
      api<BriefData>("/api/briefs").then((d) => setBriefs(d.items)),
      api<Digest | null>("/api/digest").then(setDigest),
    ]).catch((e: Error) => setError(e.message));
    setLoaded(true);
  }, [loadStatus]);

  const triage = useCallback(async (mode: "incremental" | "full" = "incremental") => {
    setB("triage", true);
    try { setItems((await api<TriageData>("/api/triage", { mode })).items); setError(null); }
    catch (e) { setError((e as Error).message); }
    finally { setB("triage", false); }
  }, [setB]);

  const regenerate = async (k: "digest" | "briefs") => {
    setB(k, true);
    try {
      if (k === "digest") setDigest(await api<Digest>("/api/digest", {}));
      else setBriefs((await api<BriefData>("/api/briefs", {})).items);
    } catch (e) { toast.error((e as Error).message); }
    finally { setB(k, false); }
  };

  // Initial fetch from the local API (external system sync).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  // Poll for new mail every 60s while the tab is visible.
  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => { void triage(); timer = setInterval(() => void triage(), POLL_MS); };
    const onVis = () => {
      clearInterval(timer);
      if (document.visibilityState === "visible") start();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVis); };
  }, [ready, triage]);

  const pending = items.filter((i) => i.status === "pending");
  const urgent = pending.filter((i) => i.priority === 1).length;
  const working = busy.triage || busy.digest || busy.briefs;

  const [mood, bubble] =
    !status ? ["sleepy", "Waking up…"] as const
    : error ? ["alert", "Something went wrong"] as const
    : !status.google.connected ? ["sleepy", "Connect Google to get started"] as const
    : !status.providerConfigured ? ["sleepy", "Pick an AI provider in Settings"] as const
    : working ? ["thinking", "Looking through your inbox…"] as const
    : urgent ? ["alert", `${urgent} urgent ${urgent === 1 ? "thing needs" : "things need"} you`] as const
    : pending.length ? ["idle", `${pending.length} waiting for your OK`] as const
    : ["happy", "All caught up!"] as const;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex items-center gap-4">
        <Divina mood={mood} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Divina</h1>
          <p className="truncate text-sm text-muted-foreground" aria-live="polite">{bubble}</p>
        </div>
        <SettingsDrawer status={status} open={settingsOpen} onOpenChange={setSettingsOpen} onChanged={() => void load()} />
      </header>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 p-3 text-sm text-destructive">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={() => { setError(null); void load(); }}>Retry</Button>
        </div>
      )}

      {status && !ready && (
        <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
          <span>{!status.google.connected ? "Hi! I'm Divina. Connect your Google account and choose an AI provider and I'll start triaging." : "Almost there — choose and test an AI provider."}</span>
          <Button size="sm" onClick={() => setSettingsOpen(true)}>Open settings</Button>
        </div>
      )}

      <Tabs defaultValue="today">
        <TabsList>
          <TabsTrigger value="today">Today</TabsTrigger>
          <TabsTrigger value="inbox">Inbox{pending.length > 0 && <Badge variant="secondary">{pending.length}</Badge>}</TabsTrigger>
          <TabsTrigger value="prep">Meeting prep</TabsTrigger>
        </TabsList>
        <TabsContent value="today"><TodayTab digest={digest} loading={!loaded} busy={busy.digest} ready={ready} onRefresh={() => void regenerate("digest")} /></TabsContent>
        <TabsContent value="inbox">
          {!loaded ? <Skeleton className="h-48" /> : (
            <InboxTab items={items} onUpdate={(n) => setItems((xs) => xs.map((x) => (x.threadId === n.threadId ? n : x)))} />
          )}
        </TabsContent>
        <TabsContent value="prep"><PrepTab briefs={briefs} busy={busy.briefs} ready={ready} onRefresh={() => void regenerate("briefs")} /></TabsContent>
      </Tabs>
    </div>
  );
}
