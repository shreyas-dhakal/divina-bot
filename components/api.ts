import type { Digest, MeetingBrief, TriageItem } from "@/lib/types";

export interface Status { google: { connected: boolean; email?: string }; provider: string; providerConfigured: boolean }
export interface SettingsInfo { provider: "openai" | "claude-cli" | "codex-cli"; model?: string; hasOpenaiKey: boolean; hasSearchKey: boolean }
export interface TriageData { items: TriageItem[]; lastRunAt?: string }
export interface BriefData { items: MeetingBrief[]; lastRunAt?: string }
export type { Digest };

/** JSON fetch helper; throws Error with the server's message on failure. */
export async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, body === undefined ? undefined : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
  if (!res.ok) throw new Error((data as { error?: string } | null)?.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export interface NewsletterData {
  enabled: boolean; running?: boolean; lastSentAt?: string; lastError?: string;
  log: { at: string; kind: "sent" | "skipped" | "error" | "stopped"; detail: string }[];
}
