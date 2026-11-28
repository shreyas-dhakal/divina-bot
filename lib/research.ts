import { request } from "node:https";
import { getState } from "./store";
import type { WebFinding } from "./types";

const DUCKDUCKGO = "https://html.duckduckgo.com/html/";
const TIMEOUT_MS = 8_000;
const entities: Record<string, string> = {
  amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: '"',
  ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (!entity.startsWith("#")) return Object.hasOwn(entities, entity) ? entities[entity] : match;
    const hex = entity[1].toLowerCase() === "x";
    const code = parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

function plainText(value: unknown, limit: number): string {
  if (typeof value !== "string") return "";
  return decodeEntities(value.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim().slice(0, limit);
}

function resultUrl(value: string): URL | null {
  const base = /^(?:\/\/|\/l\/?\?)/.test(value) ? DUCKDUCKGO : undefined;
  if (!URL.canParse(value, base)) return null;
  let url = new URL(value, base);
  if (["duckduckgo.com", "html.duckduckgo.com"].includes(url.hostname) && /^\/l\/?$/.test(url.pathname)) {
    const target = url.searchParams.get("uddg") ?? "";
    if (!URL.canParse(target)) return null;
    url = new URL(target);
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
  return url;
}

type Result = { url?: unknown; title?: unknown; snippet?: unknown };

function normalize(results: Result[], count: number): WebFinding[] {
  const findings: WebFinding[] = [];
  const seen = new Set<string>();
  for (const result of results) {
    if (typeof result?.url !== "string" || !result.url.trim()) continue;
    const url = resultUrl(result.url);
    const title = plainText(result.title, 250);
    if (!url || !title) continue;
    const href = url.href;
    url.hash = "";
    if (seen.has(url.href)) continue;
    seen.add(url.href);
    findings.push({ title, url: href, snippet: plainText(result.snippet, 600) });
    if (findings.length === count) break;
  }
  return findings;
}

function fetchHtml(query: string): Promise<string> {
  const body = `q=${encodeURIComponent(query)}`;
  return new Promise((resolve, reject) => {
    const req = request(DUCKDUCKGO, {
      method: "POST",
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(body),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }, (response) => {
      const status = response.statusCode ?? 0;
      if (status !== 200) {
        response.resume();
        reject(new Error(`DuckDuckGo HTML search returned HTTP ${status}`));
        return;
      }
      let html = "";
      response.setEncoding("utf8");
      response.on("data", (chunk: string) => { html += chunk; });
      response.on("end", () => resolve(html));
      response.on("error", reject);
    });
    req.on("error", reject);
    req.end(body);
  });
}

async function duckDuckGo(query: string, count: number): Promise<WebFinding[]> {
  const html = await fetchHtml(query);
  if (/id=["']challenge-form["']/.test(html)) throw new Error("DuckDuckGo HTML search requires a challenge");
  const results: Result[] = [];
  const elements = /<(a|div)\b([^>]*\bclass=["'][^"']*\b(result__a|result__snippet)\b[^"']*["'][^>]*)>([\s\S]*?)<\/\1>/gi;
  let current: Result | undefined;
  for (const [, , attrs, kind, text] of html.matchAll(elements)) {
    if (kind === "result__a") {
      const href = attrs.match(/\bhref=["']([^"']+)["']/i)?.[1];
      current = { url: href && decodeEntities(href), title: text };
      results.push(current);
    } else if (current) {
      current.snippet = text;
    }
  }
  return normalize(results, count);
}

type ProviderResult = Result & { content?: unknown; description?: unknown };

export async function webSearch(q: string, n = 5): Promise<WebFinding[]> {
  const query = q.trim().slice(0, 600);
  if (!query || !Number.isFinite(n) || n < 1) return [];
  const count = Math.min(20, Math.floor(n));
  const key = (await getState()).searchApiKey?.trim();
  if (!key) return duckDuckGo(query, count);

  const tavily = key.startsWith("tvly-");
  const params = new URLSearchParams({ q: query, count: String(count) });
  const response = await fetch(
    tavily ? "https://api.tavily.com/search" : `https://api.search.brave.com/res/v1/web/search?${params}`,
    {
      ...(tavily ? {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query, max_results: count }),
      } : { headers: { "X-Subscription-Token": key, Accept: "application/json" } }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!response.ok) throw new Error(`${tavily ? "Tavily" : "Brave"} search returned HTTP ${response.status}`);
  const payload = await response.json() as { results?: ProviderResult[]; web?: { results?: ProviderResult[] } };
  const results = (tavily ? payload?.results : payload?.web?.results) ?? [];
  if (!Array.isArray(results)) throw new Error("Unexpected search results format");
  return normalize(results.filter(Boolean).map((result) => ({
    url: result.url,
    title: result.title,
    snippet: tavily ? result.content : result.description,
  })), count);
}
