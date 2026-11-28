import { getTriage, runTriage } from "@/lib/agent/triage";

export async function GET() {
  return Response.json(await getTriage());
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const mode = body?.mode === "full" ? "full" : "incremental";
  try {
    return Response.json(await runTriage({ mode }));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Triage failed" }, { status: 500 });
  }
}
