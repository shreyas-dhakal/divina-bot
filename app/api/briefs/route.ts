import { prepareBriefs } from "@/lib/agent/prep";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET() {
  const b = (await getState()).briefs;
  return Response.json({ items: b?.items ?? [], lastRunAt: b?.lastRunAt });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { eventId?: unknown };
  const eventId = typeof body.eventId === "string" && body.eventId ? body.eventId : undefined;
  try {
    const items = await prepareBriefs({ eventId });
    return Response.json({ items, lastRunAt: (await getState()).briefs?.lastRunAt });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
