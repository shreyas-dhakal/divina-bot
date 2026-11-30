import { listEvents } from "@/lib/calendar";

/** GET /api/events?from=ISO&to=ISO -> { items: CalEvent[] } (max 100 days). */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const from = new Date(u.searchParams.get("from") ?? "");
  const to = new Date(u.searchParams.get("to") ?? "");
  if (isNaN(+from) || isNaN(+to) || to <= from || +to - +from > 100 * 864e5)
    return Response.json({ error: "from/to must be valid ISO dates, to after from, max 100 days apart" }, { status: 400 });
  try {
    return Response.json({ items: await listEvents(from.toISOString(), to.toISOString()) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return Response.json({ error: msg }, { status: /not connected/i.test(msg) ? 401 : 500 });
  }
}
