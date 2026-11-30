"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Settings } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { DivinaMini } from "@/components/DivinaLoader";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { api, type SettingsInfo, type Status } from "./api";

const PROVIDERS = [
  { value: "openai", label: "OpenAI API key" },
  { value: "claude-cli", label: "Claude Code (local CLI)" },
  { value: "codex-cli", label: "Codex (local CLI)" },
];

export function SettingsDrawer({ status, open, onOpenChange, onChanged }: {
  status: Status | null; open: boolean; onOpenChange: (o: boolean) => void; onChanged: () => void;
}) {
  const [info, setInfo] = useState<SettingsInfo | null>(null);
  const [provider, setProvider] = useState<SettingsInfo["provider"]>("claude-cli");
  const [model, setModel] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [searchKey, setSearchKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    api<SettingsInfo>("/api/settings").then((s) => {
      setInfo(s); setProvider(s.provider); setModel(s.model ?? "");
    }).catch((e: Error) => toast.error(e.message));
  }, [open]);

  async function save(): Promise<boolean> {
    setSaving(true);
    try {
      const next = await api<SettingsInfo>("/api/settings", {
        provider, model: model.trim() || undefined,
        ...(openaiKey && { openaiKey }), ...(searchKey && { searchApiKey: searchKey }),
      });
      setInfo(next); setOpenaiKey(""); setSearchKey(""); onChanged();
      return true;
    } catch (e) { toast.error((e as Error).message); return false; }
    finally { setSaving(false); }
  }

  async function runTest() {
    setTesting(true); setTest(null);
    try {
      if (!(await save())) return;
      const r = await api<{ ok: boolean; sample?: string; error?: string }>("/api/settings/test", {});
      setTest({ ok: r.ok, text: r.ok ? (r.sample ?? "Connected.") : (r.error ?? "Test failed.") });
    } catch (e) { setTest({ ok: false, text: (e as Error).message }); }
    finally { setTesting(false); }
  }

  async function disconnect() {
    try { await api("/api/auth/google/disconnect", {}); onChanged(); toast.success("Google disconnected"); }
    catch (e) { toast.error((e as Error).message); }
  }

  const g = status?.google;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger render={<Item variant="outline" size="sm" className="w-full cursor-pointer text-left transition-colors hover:bg-accent/50" render={<button type="button" />} />}>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><Settings className="size-4" /></div>
        <ItemContent className="min-w-0">
          <ItemTitle>Settings</ItemTitle>
          <ItemDescription className="truncate">{g?.connected ? (g.email ?? "Google connected") : "Google not connected"}</ItemDescription>
        </ItemContent>
        <ItemActions><ChevronRight className="size-4 text-muted-foreground" /></ItemActions>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Settings</SheetTitle>
          <SheetDescription>Everything stays on this machine. Divina never sends or books without your click.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-5 px-4 pb-6">
          <section className="flex flex-col gap-2">
            <Label>Google account</Label>
            {g?.connected ? (
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary" className="max-w-[60%] truncate"><CheckCircle2 /> {g.email ?? "Connected"}</Badge>
                <Button variant="outline" size="sm" onClick={disconnect}>Disconnect</Button>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Connect Gmail and Calendar so Divina can read, draft and prepare.</p>
                <Button nativeButton={false} render={<a href="/api/auth/google" />}>Connect Google</Button>
              </>
            )}
          </section>
          <Separator />
          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>AI provider</Label>
              <Select value={provider} items={PROVIDERS} onValueChange={(v) => v && setProvider(v as SettingsInfo["provider"])}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PROVIDERS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {provider === "openai" && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="openai-key">OpenAI API key</Label>
                <Input id="openai-key" type="password" autoComplete="off" value={openaiKey} onChange={(e) => setOpenaiKey(e.target.value)}
                  placeholder={info?.hasOpenaiKey ? "Saved — type to replace" : "sk-…"} />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="model">Model <span className="text-muted-foreground">(optional)</span></Label>
              <Input id="model" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Provider default" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="search-key">Web search key <span className="text-muted-foreground">(optional)</span></Label>
              <Input id="search-key" type="password" autoComplete="off" value={searchKey} onChange={(e) => setSearchKey(e.target.value)}
                placeholder={info?.hasSearchKey ? "Saved — type to replace" : "Tavily or Brave key"} />
              <p className="text-xs text-muted-foreground">Used to research meeting attendees. Without it, briefs rely on email history.</p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={runTest} disabled={testing || saving}>
                {testing && <DivinaMini />} Test
              </Button>
              <Button onClick={async () => { if (await save()) toast.success("Settings saved"); }} disabled={saving || testing}>
                {saving && !testing && <DivinaMini />} Save
              </Button>
            </div>
            {test && (
              <Alert variant={test.ok ? "default" : "destructive"}>
                <AlertDescription>{test.ok ? "✓ " : ""}{test.text}</AlertDescription>
              </Alert>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
