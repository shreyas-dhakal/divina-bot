"use client";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtTime, type Digest } from "./api";

function Section({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        {items.length ? <ul className="list-disc space-y-1.5 pl-5 text-sm">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
          : <p className="text-sm text-muted-foreground">{empty}</p>}
      </CardContent>
    </Card>
  );
}

export function DigestTab({ digest, loading, busy, ready, onRefresh }: {
  digest: Digest | null; loading: boolean; busy: boolean; ready: boolean; onRefresh: () => void;
}) {
  if (loading) return <div className="flex flex-col gap-3"><Skeleton className="h-24" /><Skeleton className="h-32" /></div>;
  const refresh = (
    <Button variant="outline" size="sm" onClick={onRefresh} disabled={busy || !ready}>
      {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} {digest ? "Refresh digest" : "Make my digest"}
    </Button>
  );
  if (!digest) return (
    <Card><CardContent className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
      <p>{ready ? "No digest yet. Ask Divina to look over your day." : "Connect Google and pick an AI provider in Settings to get your daily digest."}</p>
      {refresh}
    </CardContent></Card>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{digest.headline}</h2>
          <p className="text-xs text-muted-foreground">Updated {fmtTime(digest.generatedAt)}</p>
        </div>
        {refresh}
      </div>
      <Section title="Needs you" items={digest.needsYou} empty="Nothing needs you right now." />
      <Section title="Today" items={digest.today} empty="A clear calendar today." />
      <Section title="Handled" items={digest.handled} empty="Nothing handled yet." />
    </div>
  );
}
