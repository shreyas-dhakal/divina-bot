"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { MeetingBrief, TriageItem } from "@/lib/types";
import Divina from "@/components/Divina";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { Agenda, type Range } from "@/components/Agenda";
import { SidebarCalendar } from "@/components/SidebarCalendar";
import { PrepTab } from "@/components/PrepTab";
import { InboxTab } from "@/components/InboxTab";
import { NewsletterTab } from "@/components/NewsletterTab";
import { DigestTab } from "@/components/DigestTab";
import { Badge } from "@/components/ui/badge";
import { ActivityProvider, useActivity } from "@/components/activity";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, type BriefData, type Digest, type Status, type TriageData } from "@/components/api";

export default function Home() {
  return <ActivityProvider><HomeInner /></ActivityProvider>;
}

function HomeInner() {
  const activity = useActivity();
  const [status, setStatus] = useState<Status | null>(null);
  const [briefs, setBriefs] = useState<MeetingBrief[]>([]);
  const [briefsBusy, setBriefsBusy] = useState(false);
  const [items, setItems] = useState<TriageItem[]>([]);
  const [digest, setDigest] = useState<Digest | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [triageBusy, setTriageBusy] = useState(false);
  const [digestBusy, setDigestBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tab, setTab] = useState("autopilot");
  const pending = items.filter((i) => i.status === "pending");
  // The agenda's rolling views start today (independent of the sidebar calendar); the clock is read after mount.
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [selected, setSelected] = useState<Date | null>(null); // day picked in the calendar
  const [range, setRange] = useState<Range>("week");
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { const t = new Date(); setAnchor(t); setSelected(t); }, []);

  const ready = !!status?.google.connected && !!status.providerConfigured;

  const load = useCallback(async () => {
    await api<Status>("/api/status").then(setStatus).catch((e: Error) => setError(e.message));
    await Promise.all([
      api<BriefData>("/api/briefs").then((d) => setBriefs(d.items)),
      api<TriageData>("/api/triage").then((d) => setItems(d.items)),
      api<Digest | null>("/api/digest").then(setDigest),
    ]).catch((e: Error) => setError(e.message));
    setLoaded(true);
  }, []);

  const triage = useCallback(async () => {
    setTriageBusy(true);
    const end = activity.begin();
    try { setItems((await api<TriageData>("/api/triage", { mode: "incremental" })).items); }
    catch (e) { toast.error((e as Error).message); }
    finally { setTriageBusy(false); end(); }
  }, [activity]);

  const regenerateDigest = async () => {
    setDigestBusy(true);
    const end = activity.begin();
    try { setDigest(await api<Digest>("/api/digest", {})); }
    catch (e) { toast.error((e as Error).message); }
    finally { setDigestBusy(false); end(); }
  };

  const regenerateBriefs = async () => {
    setBriefsBusy(true);
    const end = activity.begin();
    try { setBriefs((await api<BriefData>("/api/briefs", {})).items); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBriefsBusy(false); end(); }
  };

  // Initial fetch from the local API (external system sync).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  // Divina's mood (her face and motion). She shows no messages; this is all she expresses.
  const mood =
    !status ? "sleepy"
    : error ? "alert"
    : !status.google.connected || !status.providerConfigured ? "sleepy"
    : activity.busy > 0 ? "thinking"
    : "happy";

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
      <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <aside className="flex flex-col gap-4 *:shrink-0 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
          <div className="flex justify-center py-2">
            <h1 className="sr-only">Divina</h1>
            <Divina mood={mood} size={132} />
          </div>
          <SidebarCalendar ready={ready} selected={selected} onSelect={(d) => { setSelected(d); setRange("day"); }} />
          <SettingsDrawer status={status} open={settingsOpen} onOpenChange={setSettingsOpen} onChanged={() => void load()} />
        </aside>

        <main className="flex min-w-0 flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertTitle>Something went wrong</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
              <AlertAction><Button size="sm" variant="outline" onClick={() => { setError(null); void load(); }}>Retry</Button></AlertAction>
            </Alert>
          )}

          {status && !ready && (
            <Alert>
              <AlertTitle>{!status.google.connected ? "Hi! I'm Divina." : "Almost there"}</AlertTitle>
              <AlertDescription>{!status.google.connected ? "Connect your Google account and choose an AI provider and I'll help you prepare for your meetings." : "Choose and test an AI provider."}</AlertDescription>
              <AlertAction><Button size="sm" onClick={() => setSettingsOpen(true)}>Open settings</Button></AlertAction>
            </Alert>
          )}

          <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
            <TabsList>
              <TabsTrigger value="autopilot">Autopilot</TabsTrigger>
              <TabsTrigger value="agenda">Agenda</TabsTrigger>
              <TabsTrigger value="inbox">Inbox{pending.length > 0 && <Badge variant="secondary">{pending.length}</Badge>}</TabsTrigger>
              <TabsTrigger value="digest">Digest</TabsTrigger>
              <TabsTrigger value="prep">Meeting prep</TabsTrigger>
            </TabsList>
            <TabsContent value="autopilot"><NewsletterTab ready={ready} /></TabsContent>
            <TabsContent value="agenda"><Agenda ready={ready} anchor={anchor} selected={selected} range={range} onRange={setRange} /></TabsContent>
            <TabsContent value="inbox">
              <div className="flex flex-col gap-3">
                <div className="flex justify-end"><Button size="sm" variant="outline" disabled={!ready || triageBusy} onClick={() => void triage()}>{triageBusy ? "Checking…" : "Check inbox"}</Button></div>
                <InboxTab items={items} onUpdate={(n) => setItems((xs) => xs.map((x) => (x.threadId === n.threadId ? n : x)))} />
              </div>
            </TabsContent>
            <TabsContent value="digest"><DigestTab digest={digest} loading={!loaded} busy={digestBusy} ready={ready} onRefresh={() => void regenerateDigest()} /></TabsContent>
            <TabsContent value="prep"><PrepTab briefs={briefs} busy={briefsBusy} ready={ready} onRefresh={() => void regenerateBriefs()} /></TabsContent>
          </Tabs>
        </main>
      </div>
    </div>
  );
}
