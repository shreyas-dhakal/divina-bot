import { promises as fs } from "fs";
import path from "path";
import type { TriageItem, MeetingBrief, Digest } from "./types";

export interface NewsletterLog { at: string; kind: "sent" | "skipped" | "error" | "stopped"; detail: string }
export interface NewsletterState {
  enabled: boolean; // kill switch: false stops the scheduler and cancels a run in progress
  lastSentAt?: string;
  lastScheduledDay?: string; // local date (YYYY-MM-DD) of the last scheduled send
  running?: boolean; lastError?: string;
  log: NewsletterLog[]; // audit trail, newest first
}

export type Provider = "openai" | "claude-cli" | "codex-cli";

export interface State {
  tokens?: Record<string, unknown>;
  email?: string;
  provider: Provider;
  openaiKey?: string;
  model?: string;
  searchApiKey?: string; // optional Tavily/Brave key for web research
  triage?: { items: TriageItem[]; lastRunAt?: string };
  briefs?: { items: MeetingBrief[]; lastRunAt?: string };
  digest?: Digest;
  newsletter?: NewsletterState;
}

const FILE = path.join(process.cwd(), ".data", "state.json");

export async function getState(): Promise<State> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); }
  catch { return { provider: "claude-cli" }; }
}

let chain: Promise<unknown> = Promise.resolve();
/** Serialized read-modify-write so concurrent routes don't clobber each other. */
export function patchState(p: Partial<State> | ((state: State) => Partial<State>)): Promise<State> {
  const run = chain.then(async () => {
    const state = await getState();
    const next = { ...state, ...(typeof p === "function" ? p(state) : p) };
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(next, null, 2), { mode: 0o600 });
    return next;
  });
  chain = run.catch(() => {});
  return run;
}
